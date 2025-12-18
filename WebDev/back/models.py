from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime

class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    password: str
    display: str
    avatar: str = "../assets/img/defaultpfp.png"

class Post(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user: str
    display: str
    avatar: str
    text: str
    image: Optional[str] = None
    likes: int = 0
    ts: int
