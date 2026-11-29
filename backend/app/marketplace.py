"""Read-only pages that other features start from.

Deliberately small: filters, comparison and nearby search are features 2.2 and 2.3,
and publishing requirements is feature 1.3.
"""
from flask import Blueprint, g, jsonify
from sqlalchemy import select
from sqlalchemy.orm import joinedload, selectinload

from . import ApiError
from .auth import require_role
from .models import Product, Project, Requirement, RequirementItem, Seller, User, db, local_iso, plain_number

bp = Blueprint("marketplace", __name__, url_prefix="/api")


def seller_json(seller):
    return {
        "id": seller.id,
        "name": seller.shop_name,
        "type": seller.seller_type,
        "area": seller.area,
        "address": seller.shop_address,
    }


def listing_json(product):
    return {
        "id": product.id,
        "name": product.name,
        "category": product.category,
        "brand": product.brand,
        "unit": product.unit,
        "price": plain_number(product.price),
        "stock": product.stock,
        "quantity": product.quantity,
        "seller": seller_json(product.seller),
    }


def list_products(*conditions):
    return [
        listing_json(product)
        for product in db.session.scalars(
            select(Product)
            .where(*conditions)
            .options(joinedload(Product.seller))
            .order_by(Product.name, Product.price, Product.id)
        )
    ]


@bp.get("/marketplace")
@require_role()
def marketplace():
    return jsonify(list_products())


@bp.get("/sellers/<int:seller_id>")
@require_role()
def seller_profile(seller_id):
    seller = db.session.get(Seller, seller_id)
    if seller is None:
        raise ApiError("Seller not found.", 404)
    # Phone and email stay private: contact goes through messages.
    return jsonify(seller_json(seller) | {"products": list_products(Product.seller_id == seller_id)})


@bp.get("/requirements")
@require_role("seller")
def open_requirements():
    """Open requirements, with only the items this kind of seller supplies."""
    kind = g.user.account_type
    rows = db.session.execute(
        select(Requirement, Project, User)
        .join(Project, Requirement.project_id == Project.id)
        .join(User, Project.owner_id == User.id)
        .where(Requirement.status == "open", Requirement.items.any(RequirementItem.category == kind))
        .options(selectinload(Requirement.items))
        .order_by(Requirement.published_at.desc(), Requirement.id.desc())
    )
    return jsonify(
        [
            {
                "id": requirement.id,
                "title": requirement.title,
                "area": requirement.site_area,
                "description": requirement.description,
                "publishedAt": local_iso(requirement.published_at),
                "project": project.name,
                "manager": owner.name,
                "items": [
                    {"name": i.item_name, "quantity": plain_number(i.quantity), "unit": i.unit}
                    for i in requirement.items
                    if i.category == kind
                ],
            }
            for requirement, project, owner in rows
        ]
    )
