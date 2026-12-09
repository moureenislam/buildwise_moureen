"""Server-side checks. The browser runs the same rules, but only these can be trusted."""
import json
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path

from flask import request

from . import ApiError
from .models import DHAKA

OPTIONS = json.loads(
    (Path(__file__).resolve().parents[2] / "shared" / "options.json").read_text(encoding="utf-8")
)
EMAIL = re.compile(r"[^\s@]+@[^\s@.]+(\.[^\s@.]+)+")
MIN_PASSWORD, MAX_PASSWORD = 8, 128
LIMIT = Decimal(10) ** 12


class Form:
    """Reads a JSON body field by field and collects every error before failing."""

    def __init__(self, data=None):
        """Reads the request body, or `data` when given, such as one row of a list."""
        data = request.get_json() if data is None else data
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


# ---- Member-2 ----

MAX_ESTIMATE_ITEMS = 500
MAX_QUANTITY = Decimal(10) ** 11
MAX_DELIVERY_DAYS = 365
MAX_VALIDITY_DAYS = 180


def read_estimation():
    """Title and items of an estimation the user corrected after reading an Excel file."""
    form = Form()
    title = form.text("title", "Estimation title")
    items = form.data.get("items")
    cleaned = []
    if not isinstance(items, list) or not items:
        form.error("items", "Add at least one item.")
    elif len(items) > MAX_ESTIMATE_ITEMS:
        form.error("items", f"An estimation can have at most {MAX_ESTIMATE_ITEMS} items.")
    else:
        for index, item in enumerate(items):
            row = Form(item if isinstance(item, dict) else {})
            values = {
                "name": row.text("name", "Item name", limit=200),
                "category": row.choice("category", OPTIONS["itemCategories"], "Choose a category."),
                "quantity": row._decimal("quantity"),
                "unit": row.choice("unit", OPTIONS["estimateUnits"], "Choose a unit."),
            }
            quantity = values["quantity"]
            if quantity is None or not 0 < quantity < MAX_QUANTITY or quantity != round(quantity, 3):
                row.error("quantity", "Enter a quantity greater than 0, with at most 3 decimal places.")
            for name, message in row.errors.items():
                form.error(f"items.{index}.{name}", message)
            cleaned.append(values)
    if form.errors:
        raise ApiError("Some rows still have problems. Fix the highlighted cells.", 400, form.errors)
    return title, cleaned


def read_offer(item_ids):
    """A seller's offer. `item_ids` are the requirement items this seller may price."""
    form = Form()
    items = form.data.get("items")
    prices = {}
    if not isinstance(items, list) or not items:
        form.error("items", "Price at least one item.")
    else:
        for index, item in enumerate(items):
            row = Form(item if isinstance(item, dict) else {})
            item_id = row.record_id("itemId", "Choose an item from the requirement.")
            price = row.amount("unitPrice", "Enter a unit price greater than 0.")
            if item_id is not None and item_id not in item_ids:
                row.error("itemId", "Choose an item from the requirement.")
            elif item_id in prices:
                row.error("itemId", "Each item can be priced once.")
            for name, message in row.errors.items():
                form.error(f"items.{index}.{name}", message)
            if not row.errors:
                prices[item_id] = price

    days = form.whole_number("deliveryDays", "Enter the number of days.")
    if days is None or not 1 <= days <= MAX_DELIVERY_DAYS:
        form.error("deliveryDays", f"Enter between 1 and {MAX_DELIVERY_DAYS} days.")
    valid_until = form.date("validUntil", "Valid until")
    today = datetime.now(DHAKA).date()
    if valid_until and valid_until < today:
        form.error("validUntil", "The offer must be valid until today or later.")
    elif valid_until and (valid_until - today).days > MAX_VALIDITY_DAYS:
        form.error("validUntil", f"Choose a date within {MAX_VALIDITY_DAYS} days.")
    note = form.text("note", "Note", limit=500, required=False)
    form.check()
    return {"prices": prices, "delivery_days": days, "valid_until": valid_until, "note": note or None}


def read_counter():
    form = Form()
    total = form.amount("total", "Enter an amount greater than 0.")
    note = form.text("note", "Note", limit=500, required=False)
    form.check()
    return total, note or None


def read_note():
    """An optional note, such as why an offer was rejected. The body may be empty."""
    if not request.get_data():
        return None
    form = Form()
    note = form.text("note", "Note", limit=500, required=False)
    form.check()
    return note or None


def read_order_status():
    form = Form()
    status = form.choice("status", ("delivered", "completed"), "Choose delivered or completed.")
    form.check()
    return status
