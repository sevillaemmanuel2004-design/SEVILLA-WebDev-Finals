from sqlmodel import Session, select
from models import User, Post

def get_users(session: Session):
    return session.exec(select(User)).all()

def get_user_by_id(session: Session, user_id: int):
    return session.get(User, user_id)

def create_user(session: Session, user: User):
    session.add(user)
    session.commit()
    session.refresh(user)
    return user

def get_posts(session: Session):
    return session.exec(select(Post)).all()

def create_post(session: Session, post: Post):
    session.add(post)
    session.commit()
    session.refresh(post)
    return post