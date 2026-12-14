"""Server-side checks. The browser runs the same rules, but only these can be trusted."""
import json
import re
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

from flask import request

from . import ApiError

OPTIONS = json.loads(
    (Path(__file__).resolve().parents[2] / "shared" / "options.json").read_text(encoding="utf-8")
)
EMAIL = re.compile(r"[^\s@]+@[^\s@.]+(\.[^\s@.]+)+")
MIN_PASSWORD, MAX_PASSWORD = 8, 128
LIMIT = Decimal(10) ** 12


class Form:
    """Reads a JSON body field by field and collects every error before failing."""

    def __init__(self):
        data = request.get_json()
        if not isinstance(data, dict):
            raise ApiError("Expected a JSON object.")
        self.data = data
        self.errors = {}

    def error(self, name, message):
        self.errors.setdefault(name, message)

    def check(self):
        if self.errors:
            raise ApiError("Please fix the highlighted fields.", 400, self.errors)

    def text(self, name, label, limit=100, required=True):
        value = self.data.get(name)
        value = value.strip() if isinstance(value, str) else ""
        if "\x00" in value:
            self.error(name, f"{label} contains an invalid character.")
        elif required and not value:
            self.error(name, f"{label} is required.")
        elif len(value) > limit:
            self.error(name, f"{label} must be {limit} characters or fewer.")
        return value

    def choice(self, name, options, message):
        value = self.data.get(name)
        if not isinstance(value, str) or value not in options:
            self.error(name, message)
            return None
        return value

    def amount(self, name, message):
        """A number above 0 with at most two decimals."""
        value = self._decimal(name)
        if value is None or not 0 < value < LIMIT or value != round(value, 2):
            self.error(name, message)
            return None
        return value

    def whole_number(self, name, message):
        """An optional whole number, 0 or more."""
        if self.data.get(name) is None:
            return None
        value = self._decimal(name)
        if value is None or not 0 <= value < LIMIT or value != int(value):
            self.error(name, message)
            return None
        return int(value)

    def record_id(self, name, message):
        value = self.data.get(name)
        if isinstance(value, bool) or not isinstance(value, int) or not 0 < value < 2**31:
            self.error(name, message)
            return None
        return value

    def _decimal(self, name):
        value = self.data.get(name)
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            return None
        try:
            number = Decimal(str(value))
        except InvalidOperation:
            return None
        return number if number.is_finite() else None

    def date(self, name, label):
        value = self.data.get(name)
        try:
            parsed = date.fromisoformat(value) if isinstance(value, str) and value else None
        except ValueError:
            parsed = None
        if parsed is None or parsed.year < 1900:
            self.error(name, f"{label} is not a valid date.")
            return None
        return parsed


def read_credentials():
    form = Form()
    email = form.text("email", "Email", limit=254)
    password = form.data.get("password")
    if not isinstance(password, str) or not password:
        form.error("password", "Password is required.")
    form.check()
    return email.lower(), password


def read_registration():
    form = Form()
    account_type = form.choice("accountType", OPTIONS["accountTypes"], "Select an account type.")
    is_seller = account_type in OPTIONS["categories"]
    values = {
        "account_type": account_type,
        "name": form.text("name", "Shop name" if is_seller else "Name"),
        "email": form.text("email", "Email", limit=254).lower(),
        "area": form.text("area", "Area", required=is_seller),
        "shop_address": form.text("shopAddress", "Shop address", limit=200, required=is_seller),
    }
    if values["email"] and not EMAIL.fullmatch(values["email"]):
        form.error("email", "Enter a valid email address.")

    password = form.data.get("password")
    if not isinstance(password, str) or not password:
        form.error("password", "Password is required.")
    elif not MIN_PASSWORD <= len(password) <= MAX_PASSWORD:
        form.error("password", f"Password must be {MIN_PASSWORD} to {MAX_PASSWORD} characters.")
    form.check()
    return values, password


def read_project():
    form = Form()
    division = form.choice("division", OPTIONS["districts"], "Select a division.")
    values = {
        "name": form.text("name", "Project name"),
        "project_type": form.choice("type", OPTIONS["projectTypes"], "Select a project type."),
        "division": division,
        "district": form.choice(
            "district", OPTIONS["districts"].get(division, []), "Select a district."
        ),
        "area": form.text("area", "Area / Thana"),
        "address": form.text("address", "Address", limit=200, required=False),
        "planned_budget": form.amount("budget", "Enter an amount greater than 0."),
        "status": form.choice("status", OPTIONS["editableStatuses"], "Select a project status."),
        "start_date": form.date("startDate", "Expected start date"),
        "end_date": form.date("endDate", "Expected end date"),
    }
    if values["start_date"] and values["end_date"] and values["end_date"] <= values["start_date"]:
        form.error("endDate", "End date must be after the start date.")
    form.check()
    return values


def read_closing():
    form = Form()
    reason = form.choice("reason", OPTIONS["closeReasons"], "Select a reason.")
    note = form.text("note", "Closing note", limit=200, required=False)
    form.check()
    return reason, note


def read_product(seller_type):
    form = Form()
    values = {
        "name": form.text("name", "Product name"),
        "category": form.choice("category", OPTIONS["categories"][seller_type], "Select a category."),
        "brand": form.text("brand", "Brand"),
        "unit": form.choice("unit", OPTIONS["units"], "Select a unit."),
        "price": form.amount("price", "Enter a price greater than 0."),
        "stock": form.choice("stock", OPTIONS["stockLevels"], "Select stock availability."),
        "quantity": form.whole_number("quantity", "Enter a whole number, or leave it empty."),
    }
    form.check()
    return values


def read_match():
    """The chosen product, and how many of its units make one item unit (None if not given)."""
    form = Form()
    product_id = form.record_id("productId", "Choose a product.")
    factor = None
    if form.data.get("factor") is not None:
        factor = form._decimal("factor")
        if factor is None or not Decimal("0.000001") <= factor <= 10**6:
            form.error("factor", "Enter a number greater than 0.")
        else:
            factor = round(factor, 6)
    form.check()
    return product_id, factor


def read_message(form=None):
    form = form or Form()
    body = form.text("body", "Message", limit=2000)
    form.check()
    return body


def read_new_conversation(is_seller):
    form = Form()
    values = {"requirement_id": None, "project_code": None, "product_id": None, "seller_id": None}
    if is_seller:
        values["requirement_id"] = form.record_id("requirementId", "Choose a requirement.")
    else:
        values["project_code"] = form.text("projectId", "Project")
        key, name = ("seller_id", "sellerId") if "sellerId" in form.data else ("product_id", "productId")
        values[key] = form.record_id(name, "Choose a product or a seller.")
    values["body"] = read_message(form)
    return values


ROAD_SIDES = ("north", "south", "east", "west")
DESIGN_EXTRAS = ("study", "prayer", "guest", "parentsBedroom", "servant")


def read_design_brief():
    """The brief for an AI design suggestion (feature 3.7)."""
    form = Form()

    def number(name, low, high, label, whole=True):
        value = form._decimal(name)
        step = 1 if whole else Decimal("0.5")
        if value is None or not low <= value <= high or value % step:
            unit = "" if whole else " ft, in steps of 0.5"
            form.error(name, f"{label} must be a {'whole ' if whole else ''}number from {low} to {high}{unit}.")
            return None
        return int(value) if value == int(value) else float(value)

    brief = {
        "width": number("width", 20, 100, "Width", whole=False),
        "depth": number("depth", 20, 100, "Depth", whole=False),
        "floors": number("floors", 1, 6, "Floors"),
        "flatsPerFloor": number("flatsPerFloor", 1, 2, "Flats per floor"),
        "bedrooms": number("bedrooms", 1, 5, "Bedrooms per flat"),
        "baths": number("baths", 1, 5, "Baths per flat"),
        "carSpaces": number("carSpaces", 0, 6, "Car spaces"),
        "roadSide": form.choice("roadSide", ROAD_SIDES, "Choose the side the road is on."),
    }
    for name in DESIGN_EXTRAS:
        value = form.data.get(name, False)
        if not isinstance(value, bool):
            form.error(name, "Choose yes or no.")
        brief[name] = value is True
    brief["notes"] = form.text("notes", "Notes", limit=500, required=False)
    cars, width, depth = brief["carSpaces"], brief["width"], brief["depth"]
    if cars and width and depth:
        # Cars park at the front, 8.5 ft each; a deep plot can take a second row.
        fit = int(width // 8.5) * (2 if depth >= 60 else 1)
        if cars > fit:
            form.error("carSpaces", f"At most {fit} car{'s' if fit != 1 else ''} fit at the front of a {width:g} x {depth:g} ft plot.")
    form.check()
    return brief
