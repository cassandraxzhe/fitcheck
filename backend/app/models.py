from __future__ import annotations

from datetime import date, datetime, timezone
from enum import Enum
from typing import Optional

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class Category(str, Enum):
    top = "top"
    bottom = "bottom"
    one_piece = "one_piece"
    outerwear = "outerwear"
    shoes = "shoes"
    accessory = "accessory"


SEASONS = ["spring", "summer", "fall", "winter"]


class ItemBase(SQLModel):
    name: str = ""
    category: Category = Category.top
    subcategory: str = ""  # e.g. "t-shirt", "jeans", "sneakers"
    colors: list[str] = Field(default_factory=list, sa_column=Column(JSON))  # primary first, lowercase names
    pattern: str = "solid"  # solid | stripe | plaid | floral | graphic | other
    material: str = ""  # cotton | denim | wool | leather | synthetic | ...
    formality: int = 2  # 1 loungewear .. 5 formal
    seasons: list[str] = Field(default_factory=lambda: list(SEASONS), sa_column=Column(JSON))
    brand: Optional[str] = None
    price: Optional[float] = None
    notes: str = ""


class Item(ItemBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    photo_path: Optional[str] = None
    archived: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ItemCreate(ItemBase):
    pass


class ItemRead(ItemBase):
    id: int
    photo_path: Optional[str]
    archived: bool
    created_at: datetime
    wear_count: int = 0
    last_worn: Optional[date] = None


class Outfit(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = ""
    item_ids: list[int] = Field(default_factory=list, sa_column=Column(JSON))
    source: str = "manual"  # manual | suggested
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class OutfitCreate(SQLModel):
    name: str = ""
    item_ids: list[int]
    source: str = "manual"


class WearLog(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    outfit_id: Optional[int] = None
    item_ids: list[int] = Field(default_factory=list, sa_column=Column(JSON))
    worn_on: date = Field(default_factory=date.today)


class WearCreate(SQLModel):
    outfit_id: Optional[int] = None
    item_ids: list[int] = Field(default_factory=list)
    worn_on: Optional[date] = None


class TagPrediction(SQLModel, table=True):
    """One auto-tagging call and, once the user confirms, what they actually kept.

    This is the training-data pipeline: (photo, predicted, confirmed) triples.
    `confirmed` stays null if the user abandoned the flow.
    """
    id: Optional[int] = Field(default=None, primary_key=True)
    photo_path: Optional[str] = None  # null for text-description tagging
    input_text: Optional[str] = None
    model: str = ""
    predicted: dict = Field(default_factory=dict, sa_column=Column(JSON))
    confirmed: Optional[dict] = Field(default=None, sa_column=Column(JSON(none_as_null=True)))
    changed_fields: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    context: str = ""  # "item" | "check"
    item_id: Optional[int] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    confirmed_at: Optional[datetime] = None


class ShoppingCheck(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    candidate: dict = Field(default_factory=dict, sa_column=Column(JSON))
    result: dict = Field(default_factory=dict, sa_column=Column(JSON))
    photo_path: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
