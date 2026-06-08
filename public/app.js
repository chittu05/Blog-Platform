/**
 * Syntax Blog Platform - Client Application
 * Written in standard, modern JavaScript. Handles routing, auth, posts CRUD, and comment trees.
 */

// Global state variables
const state = {
  token: localStorage.getItem('token') || null,
  user: null,
  posts: [],
  activePost: null,
  comments: []
};

// --- UTILITY: API CALLS WRAPPER ---
async function apiCall(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }

  return data;
}

// --- UTILITY: TOAST NOTIFICATIONS ---
function showToast(message, type = 'info') {
  const toast = document.getElementById('toast-notification');
  const icon = document.getElementById('toast-icon');
  const msgText = document.getElementById('toast-message');

  msgText.textContent = message;
  toast.className = `notification show ${type}`;

  // Swap icons depending on type
  if (type === 'success') {
    icon.setAttribute('data-lucide', 'check-circle');
    toast.style.borderLeftColor = 'var(--success)';
  } else if (type === 'error') {
    icon.setAttribute('data-lucide', 'alert-triangle');
    toast.style.borderLeftColor = 'var(--danger)';
  } else {
    icon.setAttribute('data-lucide', 'info');
    toast.style.borderLeftColor = 'var(--primary)';
  }
  
  if (window.lucide) {
    lucide.createIcons();
  }

  // Clear previous timeout if exists
  if (toast.timeoutId) {
    clearTimeout(toast.timeoutId);
  }

  toast.timeoutId = setTimeout(() => {
    toast.classList.remove('show');
  }, 3500);
}

// --- UTILITY: DATE FORMATTER (HUMANIZED) ---
function formatTimestamp(dateString) {
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Some time ago';
  
  const now = new Date();
  const diffMs = now - date;
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 10) return 'Just now';
  if (diffSecs < 60) return `${diffSecs}s ago`;
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

// --- ROUTER: CLIENT SIDE ROUTING ENGINE ---
const router = {
  routes: {
    home: () => loadHomeScreen(),
    post: (id) => loadPostDetailScreen(id),
    create: () => loadPostFormScreen(),
    edit: (id) => loadPostFormScreen(id)
  },

  init() {
    window.addEventListener('hashchange', () => this.handleRouting());
    this.handleRouting();
  },

  handleRouting() {
    const hash = window.location.hash || '#home';
    
    // Parse routes like #post/12, #edit/12, etc.
    const parts = hash.substring(1).split('/');
    const routeName = parts[0];
    const parameter = parts[1] || null;

    if (this.routes[routeName]) {
      this.routes[routeName](parameter);
    } else {
      this.routes.home();
    }
  },

  navigate(hash) {
    window.location.hash = hash;
  }
};

// --- AUTHENTICATION FLOWS ---
async function verifySession() {
  if (!state.token) {
    state.user = null;
    updateNavigation();
    return;
  }

  try {
    const data = await apiCall('/auth/me');
    state.user = data.user;
  } catch (err) {
    // Token is likely invalid or expired, clear it
    console.warn('Session verification failed, logging out:', err.message);
    localStorage.removeItem('token');
    state.token = null;
    state.user = null;
    showToast('Your session has expired. Please sign in again.', 'error');
  }
  updateNavigation();
}

function updateNavigation() {
  const navContainer = document.getElementById('nav-links');
  
  if (state.user) {
    navContainer.innerHTML = `
      <a href="#create" class="btn btn-secondary btn-sm">
        <i data-lucide="plus" style="width: 14px; height: 14px;"></i> Write Article
      </a>
      <span style="font-size: 0.88rem; color: var(--text-main); font-weight: 600;">
        @${state.user.username}
      </span>
      <a href="#" class="nav-link" id="btn-logout" onclick="app.handleLogout(event)">Log out</a>
    `;
  } else {
    navContainer.innerHTML = `
      <a href="#" class="nav-link" onclick="app.openModal('modal-login'); event.preventDefault();">Sign In</a>
      <a href="#" class="btn btn-primary btn-sm" onclick="app.openModal('modal-register'); event.preventDefault();">Register</a>
    `;
  }

  if (window.lucide) {
    lucide.createIcons();
  }
}

// Modal handling logic
function openModal(modalId) {
  document.getElementById(modalId).classList.add('open');
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('open');
}

function switchModal(closeId, openId) {
  closeModal(closeId);
  setTimeout(() => openModal(openId), 200);
}

async function handleLogin(event) {
  event.preventDefault();
  const identifier = document.getElementById('login-identifier').value;
  const password = document.getElementById('login-password').value;

  try {
    const data = await apiCall('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    });

    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('token', data.token);
    
    closeModal('modal-login');
    showToast(data.message, 'success');
    updateNavigation();
    
    // Refresh page / view
    router.handleRouting();
    
    // Clear forms
    document.getElementById('form-login').reset();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleRegister(event) {
  event.preventDefault();
  const username = document.getElementById('register-username').value;
  const email = document.getElementById('register-email').value;
  const password = document.getElementById('register-password').value;

  try {
    const data = await apiCall('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password })
    });

    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('token', data.token);

    closeModal('modal-register');
    showToast(data.message, 'success');
    updateNavigation();

    router.handleRouting();
    document.getElementById('form-register').reset();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function handleLogout(event) {
  event.preventDefault();
  localStorage.removeItem('token');
  state.token = null;
  state.user = null;
  
  showToast('Logged out. See you next time!', 'success');
  updateNavigation();
  router.navigate('#home');
}


// --- SCREEN RENDERING: HOME SCREEN ---
async function loadHomeScreen() {
  const viewport = document.getElementById('app-viewport');
  
  // Render structure immediately with search bar, then load posts asynchronously
  viewport.innerHTML = `
    <section class="home-hero">
      <h1 class="home-title">Thoughts, guides, and developer logs.</h1>
      <p class="home-subtitle">Written by developers sharing practical tips and software engineering experiences.</p>
    </section>

    <div class="search-wrapper">
      <i class="search-icon" data-lucide="search" style="width: 18px; height: 18px;"></i>
      <input type="text" class="search-input" id="search-bar" placeholder="Search by title or topic..." value="${app.searchTerm || ''}">
    </div>

    <div id="posts-container">
      <div class="loader-spinner">
        <div class="spinner"></div>
      </div>
    </div>
  `;

  if (window.lucide) {
    lucide.createIcons();
  }

  // Set up search listener
  const searchInput = document.getElementById('search-bar');
  
  // Focus search and place cursor at end if there's already search term
  if (app.searchTerm) {
    searchInput.focus();
    searchInput.setSelectionRange(app.searchTerm.length, app.searchTerm.length);
  }

  searchInput.addEventListener('input', debounce((e) => {
    app.searchTerm = e.target.value.trim();
    fetchAndRenderPosts(app.searchTerm);
  }, 350));

  // Run initial fetch
  await fetchAndRenderPosts(app.searchTerm);
}

// Debounce helper to prevent excessive API requests on search keypress
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

async function fetchAndRenderPosts(query = '') {
  const container = document.getElementById('posts-container');
  if (!container) return; // view has changed

  try {
    const endpoint = query ? `/posts?q=${encodeURIComponent(query)}` : '/posts';
    const data = await apiCall(endpoint);
    state.posts = data.posts;

    if (state.posts.length === 0) {
      container.innerHTML = `
        <div class="empty-posts-state">
          <div class="empty-posts-title">No articles matched your search</div>
          <p>Try searching for different keywords or clear the search input.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="posts-grid">
        ${state.posts.map(post => `
          <a href="#post/${post.id}" class="post-card">
            <div class="card-meta">
              <span class="author-badge">@${escapeHtml(post.author_username)}</span>
              <span>•</span>
              <span>${formatTimestamp(post.created_at)}</span>
            </div>
            <h2 class="card-title">${escapeHtml(post.title)}</h2>
            <p class="card-excerpt">${escapeHtml(post.excerpt)}</p>
            <div class="card-footer">
              <span class="read-more-link">
                Read Article <i data-lucide="chevron-right" style="width: 14px; height: 14px;"></i>
              </span>
            </div>
          </a>
        `).join('')}
      </div>
    `;

    if (window.lucide) {
      lucide.createIcons();
    }
  } catch (err) {
    container.innerHTML = `
      <div class="empty-posts-state" style="border: 1px dashed var(--danger); padding: 3rem;">
        <div class="empty-posts-title" style="color: var(--danger)">Unable to load posts</div>
        <p>${escapeHtml(err.message)}</p>
      </div>
    `;
  }
}

// --- SCREEN RENDERING: POST DETAIL SCREEN ---
async function loadPostDetailScreen(postId) {
  const viewport = document.getElementById('app-viewport');
  viewport.innerHTML = `
    <div class="loader-spinner">
      <div class="spinner"></div>
    </div>
  `;

  try {
    // Load post detail and comments in parallel
    const [postData, commentData] = await Promise.all([
      apiCall(`/posts/${postId}`),
      apiCall(`/posts/${postId}/comments`)
    ]);

    state.activePost = postData.post;
    state.comments = commentData.comments;

    const isPostOwner = state.user && state.user.id === state.activePost.user_id;

    viewport.innerHTML = `
      <div class="post-detail-container">
        <a href="#home" class="post-back-btn">
          <i data-lucide="arrow-left" style="width: 16px; height: 16px;"></i> Back to overview
        </a>

        <article>
          <header class="post-detail-header">
            <div class="post-detail-meta">
              <div class="post-author-info">
                <div class="author-avatar-circle">
                  ${escapeHtml(state.activePost.author_username[0].toUpperCase())}
                </div>
                <span style="font-weight: 600; color: var(--text-main);">
                  @${escapeHtml(state.activePost.author_username)}
                </span>
              </div>
              <span>•</span>
              <span>Published ${formatTimestamp(state.activePost.created_at)}</span>
              ${state.activePost.updated_at !== state.activePost.created_at ? `
                <span>•</span>
                <span style="font-style: italic; color: var(--text-dim);">
                  (Edited)
                </span>
              ` : ''}
            </div>

            <h1 class="post-detail-title">${escapeHtml(state.activePost.title)}</h1>

            ${isPostOwner ? `
              <div class="post-actions-panel">
                <a href="#edit/${state.activePost.id}" class="btn btn-secondary btn-sm">
                  <i data-lucide="edit-3" style="width: 14px; height: 14px;"></i> Edit
                </a>
                <button class="btn btn-danger btn-sm" onclick="app.handleDeletePost(${state.activePost.id})">
                  <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i> Delete
                </button>
              </div>
            ` : ''}
          </header>

          <div class="post-detail-body">${formatBodyContent(state.activePost.content)}</div>
        </article>

        <!-- Comments Section -->
        <section class="comments-wrapper" style="border-top: 1px solid var(--border-color); padding-top: 3rem; margin-top: 3rem;">
          <h3 class="comments-section-title">
            Discussion
            <span class="comments-count-badge" id="comments-count">${state.comments.length}</span>
          </h3>

          <!-- New Comment input -->
          <div id="comment-form-container">
            ${state.user ? `
              <form class="comment-input-card" onsubmit="app.handleCreateComment(event, ${state.activePost.id})">
                <textarea 
                  class="comment-textarea" 
                  id="comment-text" 
                  placeholder="Share your thoughts on this article..." 
                  required
                ></textarea>
                <div class="comment-card-footer">
                  <button type="submit" class="btn btn-primary btn-sm">
                    Post Comment <i data-lucide="send" style="width: 12px; height: 12px;"></i>
                  </button>
                </div>
              </form>
            ` : `
              <div class="comment-login-banner">
                <p>Join the conversation! Please <a href="#" class="form-helper-link" onclick="app.openModal('modal-login'); event.preventDefault();">sign in</a> to write a comment.</p>
              </div>
            `}
          </div>

          <!-- Comments List -->
          <div class="comments-list" id="comments-list-element">
            ${renderCommentsList()}
          </div>
        </section>
      </div>
    `;

    if (window.lucide) {
      lucide.createIcons();
    }
  } catch (err) {
    viewport.innerHTML = `
      <div style="max-width: 600px; margin: 4rem auto; text-align: center;">
        <h2 style="color: var(--danger); font-family: var(--font-heading); margin-bottom: 1rem;">Post Not Found</h2>
        <p style="color: var(--text-muted); margin-bottom: 2rem;">${escapeHtml(err.message)}</p>
        <a href="#home" class="btn btn-primary">Return Home</a>
      </div>
    `;
  }
}

function renderCommentsList() {
  if (state.comments.length === 0) {
    return `<div class="empty-comments-state">Be the first to share your thoughts.</div>`;
  }

  return state.comments.map(comment => {
    // Logged in user can delete if they own the comment OR own the post
    const canDelete = state.user && (
      state.user.id === comment.user_id || 
      state.user.id === state.activePost.user_id
    );

    return `
      <div class="comment-item">
        <div class="comment-avatar">
          ${escapeHtml(comment.author_username[0].toUpperCase())}
        </div>
        <div class="comment-content-wrapper">
          <div class="comment-item-header">
            <div class="comment-author-meta">
              <span class="comment-author-name">@${escapeHtml(comment.author_username)}</span>
              <span class="comment-date">${formatTimestamp(comment.created_at)}</span>
            </div>
            ${canDelete ? `
              <button 
                class="comment-delete-btn" 
                title="Delete comment" 
                onclick="app.handleDeleteComment(${comment.id}, ${comment.post_id})"
              >
                <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
              </button>
            ` : ''}
          </div>
          <div class="comment-body">${escapeHtml(comment.content)}</div>
        </div>
      </div>
    `;
  }).join('');
}

async function handleCreateComment(event, postId) {
  event.preventDefault();
  const textarea = document.getElementById('comment-text');
  const content = textarea.value;

  try {
    const data = await apiCall(`/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content })
    });

    state.comments.push(data.comment);
    
    // Clear and redraw comments list
    textarea.value = '';
    
    const countBadge = document.getElementById('comments-count');
    if (countBadge) countBadge.textContent = state.comments.length;

    const listElement = document.getElementById('comments-list-element');
    if (listElement) listElement.innerHTML = renderCommentsList();
    
    showToast(data.message, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleDeleteComment(commentId, postId) {
  if (!confirm('Are you sure you want to delete this comment?')) return;

  try {
    const data = await apiCall(`/comments/${commentId}`, {
      method: 'DELETE'
    });

    // Remove comment from state
    state.comments = state.comments.filter(c => c.id !== commentId);

    const countBadge = document.getElementById('comments-count');
    if (countBadge) countBadge.textContent = state.comments.length;

    const listElement = document.getElementById('comments-list-element');
    if (listElement) listElement.innerHTML = renderCommentsList();

    showToast(data.message, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleDeletePost(postId) {
  if (!confirm('Are you sure you want to permanently delete this post? This action cannot be undone.')) return;

  try {
    const data = await apiCall(`/posts/${postId}`, {
      method: 'DELETE'
    });
    showToast(data.message, 'success');
    router.navigate('#home');
  } catch (err) {
    showToast(err.message, 'error');
  }
}


// --- SCREEN RENDERING: CREATE / EDIT POST SCREEN ---
async function loadPostFormScreen(postId = null) {
  const viewport = document.getElementById('app-viewport');
  
  if (!state.token) {
    viewport.innerHTML = `
      <div style="max-width: 500px; margin: 5rem auto; text-align: center;">
        <h2 style="font-family: var(--font-heading); margin-bottom: 1rem;">Sign in required</h2>
        <p style="color: var(--text-muted); margin-bottom: 2rem;">You need to be registered and logged in to publish articles.</p>
        <button class="btn btn-primary" onclick="app.openModal('modal-login')">Sign In</button>
      </div>
    `;
    return;
  }

  let post = { title: '', content: '' };
  
  if (postId) {
    viewport.innerHTML = `
      <div class="loader-spinner">
        <div class="spinner"></div>
      </div>
    `;
    try {
      const data = await apiCall(`/posts/${postId}`);
      post = data.post;

      // Double check ownership
      if (post.user_id !== state.user.id) {
        showToast('You are not authorized to edit this post.', 'error');
        router.navigate(`#post/${postId}`);
        return;
      }
    } catch (err) {
      showToast(err.message, 'error');
      router.navigate('#home');
      return;
    }
  }

  viewport.innerHTML = `
    <div class="post-form-card">
      <h2 class="post-form-title">${postId ? 'Edit Article' : 'Draft New Article'}</h2>
      <form onsubmit="app.handleSavePost(event, ${postId})">
        <div class="form-group">
          <label class="form-label" for="post-title">Article Title</label>
          <input 
            class="form-input" 
            type="text" 
            id="post-title" 
            required 
            placeholder="e.g. 10 tips for writing elegant stylesheets" 
            value="${escapeHtml(post.title)}"
            minlength="5"
          >
        </div>
        <div class="form-group" style="margin-top: 1.5rem;">
          <label class="form-label" for="post-content">Body Content (Standard Text or Markdown)</label>
          <textarea 
            class="form-input post-textarea" 
            id="post-content" 
            required 
            placeholder="Start writing your article details here..."
          >${escapeHtml(post.content)}</textarea>
        </div>
        <div class="post-form-actions">
          <a href="${postId ? `#post/${postId}` : '#home'}" class="btn btn-secondary">Cancel</a>
          <button type="submit" class="btn btn-primary">
            ${postId ? 'Save Changes' : 'Publish Article'} <i data-lucide="check" style="width: 16px; height: 16px;"></i>
          </button>
        </div>
      </form>
    </div>
  `;

  if (window.lucide) {
    lucide.createIcons();
  }
}

async function handleSavePost(event, postId = null) {
  event.preventDefault();
  const title = document.getElementById('post-title').value;
  const content = document.getElementById('post-content').value;

  const endpoint = postId ? `/posts/${postId}` : '/posts';
  const method = postId ? 'PUT' : 'POST';

  try {
    const data = await apiCall(endpoint, {
      method,
      body: JSON.stringify({ title, content })
    });

    showToast(data.message, 'success');
    
    // Redirect to the post detail view
    router.navigate(`#post/${data.post.id}`);
  } catch (err) {
    showToast(err.message, 'error');
  }
}


// --- HTML ESCAPE HELPER ---
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Minimal body content formatter (converts double newlines to paragraphs)
function formatBodyContent(str) {
  if (!str) return '';
  
  // Basic markdown styling formatting (bold, italic, list items)
  let html = escapeHtml(str);
  
  // Formats double newlines into clean paragraph elements
  html = html.split(/\n\s*\n/).map(para => {
    // If paragraph starts with a list item, format it slightly
    if (para.trim().startsWith('- ') || para.trim().startsWith('* ')) {
      const items = para.split(/\n[*\-]\s+/).map(item => {
        // Strip out lists indicator
        const cleanItem = item.replace(/^[*\-]\s+/, '');
        return `<li>${cleanItem}</li>`;
      }).join('');
      return `<ul style="margin-left: 1.5rem; margin-bottom: 1rem;">${items}</ul>`;
    }
    return `<p style="margin-bottom: 1.25rem;">${para.replace(/\n/g, '<br>')}</p>`;
  }).join('');

  return html;
}


// --- APP INITIALIZATION ---
async function initApp() {
  await verifySession();
  router.init();

  // Bind logo click to reset search and navigate home
  const logo = document.getElementById('nav-logo');
  if (logo) {
    logo.addEventListener('click', (e) => {
      e.preventDefault();
      app.searchTerm = '';
      router.navigate('#home');
      // If we are already on #home, hashchange won't fire, so load home screen manually
      if (window.location.hash === '#home' || window.location.hash === '') {
        loadHomeScreen();
      }
    });
  }
}

// Boot script trigger
window.addEventListener('DOMContentLoaded', initApp);

// Export public APIs to window for inline onclick attributes in HTML
window.app = {
  searchTerm: '',
  openModal,
  closeModal,
  switchModal,
  handleLogin,
  handleRegister,
  handleLogout,
  handleCreateComment,
  handleDeleteComment,
  handleDeletePost,
  handleSavePost
};
