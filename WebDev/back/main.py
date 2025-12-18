from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select
from fastapi import Body
from database import create_db_and_tables, get_session
from models import User, Post


app = FastAPI()

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # allow all origins for testing
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


create_db_and_tables()

# ---------- AUTH ----------
@app.post("/login")
def login(data: dict, session: Session = Depends(get_session)):
    stmt = select(User).where(User.username == data["username"])
    user = session.exec(stmt).first()
    if not user or user.password != data["password"]:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return user

@app.post("/signup")
def signup(user: User, session: Session = Depends(get_session)):
    session.add(user)
    session.commit()
    session.refresh(user)
    return user

# ---------- USERS ----------
@app.get("/users")
def get_users(session: Session = Depends(get_session)):
    return session.exec(select(User)).all()

# ---------- POSTS ----------
@app.get("/posts")
def get_posts(session: Session = Depends(get_session)):
    return session.exec(select(Post)).all()

@app.post("/posts")
def create_post(post: Post, session: Session = Depends(get_session)):
    session.add(post)
    session.commit()
    session.refresh(post)
    return post

@app.delete("/posts/{post_id}")
def delete_post(post_id: int, session: Session = Depends(get_session)):
    post = session.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404)
    session.delete(post)
    session.commit()
    return {"ok": True}


@app.put("/users/{username}/avatar")
def update_avatar(username: str, data: dict, session: Session = Depends(get_session)):
    stmt = select(User).where(User.username == username)
    user = session.exec(stmt).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    new_avatar = data.get("avatar")
    user.avatar = new_avatar
    session.add(user)

    # Update all posts by this user
    stmt_posts = select(Post).where(Post.user == username)
    posts = session.exec(stmt_posts).all()
    for post in posts:
        post.avatar = new_avatar
        session.add(post)

    session.commit()
    session.refresh(user)
    return user

@app.put("/posts/{post_id}/avatar")
def update_post_avatar(post_id: int, request: dict = Body(...), session: Session = Depends(get_session)):
    post = session.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    avatar_data = request.get("avatar")
    if not avatar_data:
        raise HTTPException(status_code=400, detail="No avatar provided")
    
    post.avatar = avatar_data
    session.add(post)
    session.commit()
    return post

# PUT /users/{username}/follow
@app.put("/users/{username}/follow")
def follow_user(username: str, data: dict = Body(...), session: Session = Depends(get_session)):
    current_username = data.get("current")
    if not current_username:
        raise HTTPException(status_code=400, detail="Current user not provided")

    current_user = session.get(User, current_username)
    target_user = session.get(User, username)
    if not current_user or not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    if not hasattr(current_user, "following"):
        current_user.following = []

    if username in current_user.following:
        # Unfollow
        current_user.following.remove(username)
    else:
        # Follow
        current_user.following.append(username)

    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return current_user