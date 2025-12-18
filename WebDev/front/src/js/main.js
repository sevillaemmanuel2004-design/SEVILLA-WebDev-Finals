/*
  main.js — backend-powered version
  Backend: FastAPI + SQLModel
*/

(function () {
  // ---------------- Utilities ----------------
  function el(q) { return document.querySelector(q); }
  function els(q) { return Array.from(document.querySelectorAll(q)); }

  const API = "http://127.0.0.1:8000";
  const CURRENT_KEY = "Amielverse_currentUser";

  function go(page) {
    const base = location.pathname.includes('/pages/') ? '' : 'pages/';
    location.href = base + page;
  }

  function currentUser() {
    return localStorage.getItem(CURRENT_KEY);
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;')
      .replace(/'/g,'&#39;');
  }

  function timeAgo(ts) {
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    return `${Math.floor(h / 24)}d`;
  }

    // ---------------- Brainrot Filter ----------------
  const BRAINROT_KEYWORDS = ["Skibidi","skibidi","toilet","gyatt","mewing","mew","rizz","rizzing",
    "rizzler","sigma","Ohio","bussin’","cook","cooking","let","him/her","baddie",
    "fanum","tax","drake","nonchalant","aura","grimace","shake","edging","edge",
    "goon","gooning","looksmaxing","alpha","griddy","baby","gronk","diddy",
    "Qaundale","dingle","Sus","sussy","imposter","among","us","Reese’s","pieces",
    "life","saver","gummies","meme","devious","Ei","ei","ratio","L","bozo","brain",
    "rot","ishowspeed/ishowmeat","bing","chilling","bomboclat","mog","mogging",
    "yap","yapping","yapper","goonmaxing","Freddy","fazbear","Kai","cenat","oil"];

  function containsBrainrot(text){
    const lower = text.toLowerCase();
    return BRAINROT_KEYWORDS.some(word => lower.includes(word));
  }

  // ---------------- Auth ----------------
  function requireAuth() {
    if ((/feed.html|profile.html/).test(location.pathname) && !currentUser()) {
      go('login.html');
    }
  }

  async function handleLogin() {
    const form = el('#loginForm');
    if (!form) return;

    form.addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const res = await axios.post(`${API}/login`, {
          username: el('#loginUsername').value,
          password: el('#loginPassword').value
        });
        localStorage.setItem(CURRENT_KEY, res.data.username);
        go('feed.html');
      } catch {
        el('#loginError').textContent = 'Invalid username or password';
      }
    });
  }

  async function handleSignup() {
    const form = el('#signupForm');
    if (!form) return;

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const username = el('#signupUsername').value;
      const password = el('#signupPassword').value;
      const display = el('#signupDisplay')?.value || username;

      await axios.post(`${API}/signup`, {
        username,
        password,
        display,
        avatar: '../assets/img/defaultpfp.png'
      });

      localStorage.setItem(CURRENT_KEY, username);
      go('feed.html');
    });
  }

  // ---------------- Feed ----------------
  async function renderFeed() {
    const feedEl = el('#feed');
    if (!feedEl) return;

    const res = await axios.get(`${API}/posts`);
    const posts = res.data.sort((a,b) => b.ts - a.ts);
    const current = currentUser();
    const usersRes = await axios.get(`${API}/users`);
    const allUsers = usersRes.data;
    const currentUserObj = allUsers.find(u => u.username === current);

    feedEl.innerHTML = ''; // clear feed

    posts.forEach(p => {
      const article = document.createElement('article');
      article.className = 'post';

      article.innerHTML = `
        <div class="meta">
          <img class="avatar" src="${p.avatar}">
          <div>
            <strong>${escapeHtml(p.display)}</strong>
            <div class="muted tiny">@${p.user} · ${timeAgo(p.ts)}</div>
          </div>
        </div>
        <p>${escapeHtml(p.text)}</p>
        ${p.image ? `<img class="post-img" src="${p.image}" alt="post image">` : ''}
      `;
      
      // Only show follow button if post is NOT by current user
      if (p.user !== current) {
        const isFollowing = currentUserObj?.following?.includes(p.user);
        
        const followBtn = document.createElement('button');
        followBtn.className = 'btn follow-btn';
        followBtn.textContent = isFollowing ? 'Unfollow' : 'Follow';
        followBtn.dataset.user = p.user;

        followBtn.onclick = async () => {
          try {
            await axios.put(`${API}/users/${p.user}/follow`, { current: currentUser() });
            renderFeed();       // refresh feed buttons
            renderSidebar();    // refresh sidebar (following list)
          } catch (err) {
            console.error("Failed to follow/unfollow:", err);
          }
        };

        article.querySelector('.meta').appendChild(followBtn);
      }
      // Add delete button if post belongs to current user
      if (p.user === current) {
        const delBtn = document.createElement('button');
        delBtn.className = 'btn delete-btn';
        delBtn.textContent = 'Delete';
        delBtn.dataset.id = p.id;
        delBtn.onclick = async () => {
          if (!confirm('Delete this post?')) return;
          await axios.delete(`${API}/posts/${p.id}`);
          renderFeed();
        };
        article.querySelector('.meta').appendChild(delBtn);
      }

      feedEl.appendChild(article);
    });
  }

  // ---------------- Composer ----------------
  function handleComposer() {
    const form = el('#postForm');
    if (!form) return;

    const fileInput = el('#postImage');
    const preview = el('#imagePreview');
    const ta = el('#postText');

    // Preview logic
    fileInput?.addEventListener('change', () => {
      preview.innerHTML = '';
      const file = fileInput.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        const img = document.createElement('img');
        img.src = reader.result;
        preview.appendChild(img);
      };
      reader.readAsDataURL(file);
    });

    // Submit
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const text = ta.value.trim();
      const file = fileInput?.files[0];

      if (text && containsBrainrot(text)) {
        alert("Your post contains banned words and cannot be posted!");
        return;
      }
      
      if (!text && !file) return;

      let imageData = null;

      if (file) {
        // Await the FileReader result
        imageData = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      // Send post to backend
      await axios.post(`${API}/posts`, {
        user: currentUser(),
        display: currentUser(),
        avatar: '../assets/img/defaultpfp.png',
        text,
        image: imageData,
        likes: 0,
        ts: Date.now()
      });

      // Reset form
      ta.value = '';
      if (fileInput) fileInput.value = '';
      if (preview) preview.innerHTML = '';

      // Refresh feed
      renderFeed();
    });
  }

  // ---------------- Profile ----------------
  async function renderProfile() {
    const dispEl = el('#profileDisplay');
    if (!dispEl) return;

    const params = new URLSearchParams(location.search);
    const username = params.get('user') || currentUser();

    // Fetch users and posts
    const [usersRes, postsRes] = await Promise.all([
      axios.get(`${API}/users`),
      axios.get(`${API}/posts`)
    ]);
    const users = usersRes.data;
    const posts = postsRes.data.filter(p => p.user === username);
    const user = users.find(u => u.username === username);
    if (!user) return;

    // Fill profile info
    dispEl.textContent = user.display;
    el('#profileHandle').textContent = '@' + user.username;
    el('#profileAvatar').src = user.avatar;

    // Render posts
    el('#profilePosts').innerHTML = posts.map(p => `
      <article class="post">
        <p>${escapeHtml(p.text)}</p>
        ${p.image ? `<img class="post-img" src="${p.image}" alt="post image">` : ''}
      </article>
    `).join('');

    // Profile picture upload
    const profileInput = el('#profileImageInput');
    if (profileInput && username === currentUser()) {
      profileInput.style.display = 'block';
      profileInput.onchange = async () => {
        const file = profileInput.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async () => {
          const newAvatar = reader.result;
          el('#profileAvatar').src = newAvatar;

          try {
            // 1. Update user avatar
            await axios.put(`${API}/users/${currentUser()}/avatar`, { avatar: newAvatar });

            // 2. Update all posts in parallel
            const postsRes = await axios.get(`${API}/posts`);
            const userPosts = postsRes.data.filter(p => p.user === currentUser());
            await Promise.all(
              userPosts.map(p => axios.put(`${API}/posts/${p.id}/avatar`, { avatar: newAvatar }))
            );

            // 3. Re-render feed
            renderFeed();

            // 4. Re-render profile posts with updated avatars
            renderProfile();
          } catch (err) {
            console.error("Failed to update avatar:", err);
            alert("Failed to update avatar. Check console.");
          }
        };
        reader.readAsDataURL(file);
      };
    }
  }

  // ---------------- Nav ----------------
  function wireNav() {
    const side = el('#sidebarUser');
    if (side) side.textContent = currentUser() || 'Not signed in';

    els('#logoutBtn, #logoutBtn2').forEach(b =>
      b.onclick = () => {
        localStorage.removeItem(CURRENT_KEY);
        go('login.html');
      }
    );
  }

  async function renderSidebar() {
    const sidebarEl = el('#sidebarFriends');
    if (!sidebarEl) return;

    const users = (await axios.get(`${API}/users`)).data;
    const currentUserObj = users.find(u => u.username === currentUser());

    sidebarEl.innerHTML = '';
    if (!currentUserObj?.following?.length) {
      sidebarEl.innerHTML = '<p class="muted tiny">You are not following anyone yet.</p>';
      return;
    }

    currentUserObj.following.forEach(f => {
      const user = users.find(u => u.username === f);
      if (!user) return;
      sidebarEl.innerHTML += `
        <div class="friend">
          <img src="${user.avatar}" class="avatar" style="width:30px;height:30px;border-radius:50%;">
          <span>${escapeHtml(user.display)}</span>
          <a class="btn ghost" href="profile.html?user=${encodeURIComponent(user.username)}">View</a>
        </div>
      `;
    });
  }

  // ---------------- Init ----------------
  requireAuth();
  handleLogin();
  handleSignup();
  

  document.addEventListener('DOMContentLoaded', () => {
    wireNav();
    renderFeed();
    renderProfile();
    handleComposer();
  });

})();
