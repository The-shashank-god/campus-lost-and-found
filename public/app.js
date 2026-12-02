
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  user: null,
  items: [],
  page: 1,
  pages: 1,
  queryTimer: null
};

const icons = {
  Electronics: '⌁',
  Books: '▤',
  Clothing: '⌁',
  Accessories: '✳',
  Keys: '⚿',
  Documents: '▧',
  Other: '✦'
};

// -------------------- API HELPER --------------------

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong.');
  }

  return data;
}

// -------------------- HELPERS --------------------

function toast(message) {
  const el = $('#toast');
  if (!el) return;

  el.textContent = message;
  el.classList.add('show');

  setTimeout(() => el.classList.remove('show'), 2800);
}

function fillOptions(select, options, first = null) {
  if (!select) return;

  select.innerHTML =
    `${first ? `<option value="">${first}</option>` : ''}` +
    options.map(x => `<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('');
}

function escapeHtml(text = '') {
  return String(text).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function dateLabel(value) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

// -------------------- LISTING CARDS --------------------

function renderItems(items, append = false) {
  const grid = $('#item-grid');

  if (!grid) return;

  if (!append) grid.innerHTML = '';

  if (!items.length && !append) {
    grid.innerHTML =
      '<div class="empty-state">No listings match that search yet. Try another filter or be the first to post one.</div>';
    return;
  }

  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'item-card';

    const image = item.imageUrl
      ? `<img src="${escapeHtml(item.imageUrl)}"
           alt="${escapeHtml(item.name)}"
           loading="lazy"
           onerror="this.remove()">`
      : `<span class="placeholder-icon">${icons[item.category] || '✦'}</span>`;

    const claimButton =
      item.status === 'open' && item.type === 'found'
        ? `<button class="claim-button"
             data-claim="${escapeHtml(item._id)}"
             data-name="${escapeHtml(item.name)}">
             Is this yours? ↗
           </button>`
        : item.status === 'open'
          ? '<span class="status-chip">Looking</span>'
          : `<span class="status-chip">${escapeHtml(item.status)}</span>`;

    card.innerHTML = `
      <div class="card-image">
        ${image}
        <span class="type-pill ${item.type === 'found' ? 'found' : 'lost'}">
          ${escapeHtml(item.type)}
        </span>
      </div>

      <div class="card-body">
        <div class="card-meta">
          <span>${escapeHtml(item.category)}</span>
          <span>·</span>
          <span>${escapeHtml(item.location)}</span>
        </div>

        <h3>${escapeHtml(item.name)}</h3>
        <p>${escapeHtml(item.description)}</p>

        <div class="card-bottom">
          <span>
            ${dateLabel(item.date)}
            ${item.owner?.name ? ` · ${escapeHtml(item.owner.name)}` : ''}
          </span>

          ${claimButton}
        </div>
      </div>
    `;

    grid.append(card);
  }
}

// -------------------- LOAD LISTINGS --------------------

async function loadItems(append = false) {
  const params = new URLSearchParams();

  const search = $('#search-input');
  const type = $('#type-filter');
  const category = $('#category-filter');
  const location = $('#location-filter');
  const sort = $('#sort-filter');

  const nextPage = append ? state.page + 1 : 1;

  const values = {
    q: search?.value.trim() || '',
    type: type?.value || '',
    category: category?.value || '',
    location: location?.value || '',
    sort: sort?.value || 'newest',
    page: nextPage,
    limit: 9
  };

  Object.entries(values).forEach(([key, value]) => {
    if (value !== '') params.set(key, value);
  });

  if (!append) {
    state.page = 1;
    $('#item-grid').innerHTML =
      '<div class="loading-state">Looking around campus…</div>';
  }

  try {
    const data = await api(`/api/items?${params}`);

    state.page = nextPage;
    state.pages = Number(data.pages) || 1;
    state.items = data.items || [];

    renderItems(data.items || [], append);

    $('#item-count').textContent = data.total ?? 0;

    $('#result-summary').textContent =
      `Showing ${Math.min(state.page * 9, data.total || 0)} of ${data.total || 0} listing${data.total === 1 ? '' : 's'}`;

    $('#load-more').hidden = state.page >= state.pages;

  } catch (err) {
    $('#item-grid').innerHTML =
      `<div class="empty-state">${escapeHtml(err.message)}</div>`;

    $('#load-more').hidden = true;
  }
}

// -------------------- NAVIGATION --------------------

function updateNavigation() {
  const nav = $('#nav-actions');

  if (!nav) return;

  nav.innerHTML = state.user
    ? `
      <button class="button button-quiet" id="open-dashboard">
        Dashboard
      </button>

      <span class="nav-user">
        Hi, ${escapeHtml(state.user.name.split(' ')[0])}
      </span>

      ${state.user.role === 'admin'
        ? '<button class="button button-quiet" id="open-admin">Admin</button>'
        : ''
      }

      <button class="button button-dark" id="logout">
        Log out
      </button>
    `
    : `
      <button class="button button-quiet" data-open-auth="login">
        Log in
      </button>

      <button class="button button-dark" data-open-auth="register">
        Join the portal <span>↗</span>
      </button>
    `;
}

// -------------------- AUTHENTICATION --------------------

function openAuth(mode) {
  const registering = mode === 'register';
  const dialog = $('#auth-dialog');

  $('#auth-title').textContent =
    registering ? 'Find your people.' : 'Come on in.';

  $('#auth-eyebrow').textContent =
    registering ? 'MAKE YOURSELF AT HOME' : 'WELCOME BACK';

  $('#auth-description').textContent =
    registering
      ? 'Join your campus community in a moment.'
      : 'Your campus community is waiting.';

  $('#name-field').hidden = !registering;
  $('#name-field input').required = registering;

  $('#auth-form [name=password]').autocomplete =
    registering ? 'new-password' : 'current-password';

  $('#auth-submit').innerHTML =
    registering
      ? 'Create my account <span>↗</span>'
      : 'Log in <span>↗</span>';

  $('#auth-switch').innerHTML =
    registering
      ? 'Already part of the portal? <button type="button" data-auth-mode="login">Log in</button>'
      : 'New around here? <button type="button" data-auth-mode="register">Create an account</button>';

  $('#auth-form').dataset.mode = mode;

  dialog.showModal();
}

async function refreshSession() {
  try {
    const data = await api('/api/auth/me');
    state.user = data.user || null;
  } catch {
    state.user = null;
  }

  updateNavigation();
}

// -------------------- REPORT ITEM --------------------

function openReport(type) {
  if (!state.user) {
    openAuth('login');
    toast('Log in to post a listing.');
    return;
  }

  $('#report-form').reset();
  $('#report-message').textContent = '';

  $('#report-form [name=type]').value = type;

  $('#report-title').textContent =
    type === 'lost' ? 'Report a lost item' : 'Report a found item';

  $('#report-dialog').showModal();
}

// -------------------- DASHBOARD ROWS --------------------

function dashboardRows(rows, kind) {
  if (!rows.length) {
    return '<div class="dashboard-row">Nothing here yet.</div>';
  }

  return rows.map(row => {
    const name = kind === 'item'
      ? row.name
      : row.item?.name || 'Removed listing';

    const status = row.status;

    return `
      <div class="dashboard-row">
        <span>
          ${escapeHtml(name)}

          <small>
            ${kind === 'item'
              ? `${escapeHtml(row.type)} · ${escapeHtml(row.location)}`
              : `Claim · ${dateLabel(row.createdAt)}`
            }
          </small>
        </span>

        <span>
          <span class="status-chip">${escapeHtml(status)}</span>

          ${kind === 'item'
            ? ` <button data-delete-item="${escapeHtml(row._id)}">Delete</button>`
            : ''
          }
        </span>
      </div>
    `;
  }).join('');
}

// -------------------- CLAIMS RECEIVED --------------------

function receivedClaimRows(claims) {
  if (!claims.length) {
    return `
      <div class="dashboard-row">
        Nobody has claimed your listings yet.
      </div>
    `;
  }

  return claims.map(claim => {
    const itemName = claim.item?.name || 'Removed listing';
    const claimantName = claim.claimant?.name || 'Unknown student';
    const claimantEmail = claim.claimant?.email || '';
    const message = claim.message || '';

    return `
      <div class="dashboard-row">
        <div>
          <strong>${escapeHtml(itemName)}</strong>

          <small>
            Claimant: ${escapeHtml(claimantName)}
          </small>

          <small>
            Email: ${escapeHtml(claimantEmail)}
          </small>

          <small>
            Message: ${escapeHtml(message)}
          </small>

          <small>
            Submitted: ${dateLabel(claim.createdAt)}
          </small>
        </div>

        <div>
          <span class="status-chip">
            ${escapeHtml(claim.status)}
          </span>

          ${claim.status === 'pending' ? `
            <div>
              <button
                data-owner-review="${escapeHtml(claim._id)}"
                data-status="approved">
                Approve
              </button>

              <button
                data-owner-review="${escapeHtml(claim._id)}"
                data-status="rejected">
                Reject
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

// -------------------- STUDENT DASHBOARD --------------------

async function showDashboard() {
  if (!state.user) {
    openAuth('login');
    return;
  }

  const dialog = $('#dashboard-dialog');

  if (!dialog.open) {
    dialog.showModal();
  }

  $('#dashboard-content').innerHTML =
    '<div class="loading-state">Loading your dashboard…</div>';

  try {
    const [data, receivedData] = await Promise.all([
      api('/api/dashboard'),
      api('/api/claims/received')
    ]);

    const items = data.items || [];
    const claims = data.claims || [];
    const received = receivedData.claims || [];

    $('#dashboard-content').innerHTML = `
      <div class="dashboard-tabs">
        <button class="active" data-tab="listings">
          My Listings (${items.length})
        </button>

        <button data-tab="claims">
          My Claims (${claims.length})
        </button>

        <button data-tab="received">
          Claims to Review (${received.length})
        </button>
      </div>

      <div class="dashboard-list" id="dashboard-list">
        ${dashboardRows(items, 'item')}
      </div>
    `;

    $('#dashboard-content').dataset.listings =
      JSON.stringify(items);

    $('#dashboard-content').dataset.claims =
      JSON.stringify(claims);

    $('#dashboard-content').dataset.received =
      JSON.stringify(received);

  } catch (err) {
    $('#dashboard-content').innerHTML =
      `<p>${escapeHtml(err.message)}</p>`;
  }
}

// -------------------- ADMIN DASHBOARD --------------------

async function showAdmin() {
  if (!state.user || state.user.role !== 'admin') {
    toast('Admin access required.');
    return;
  }

  const dialog = $('#dashboard-dialog');

  if (!dialog.open) {
    dialog.showModal();
  }

  $('#dashboard-content').innerHTML =
    '<div class="loading-state">Loading admin overview…</div>';

  try {
    const [stats, claimData, itemData] = await Promise.all([
      api('/api/admin/stats'),
      api('/api/admin/claims'),
      api('/api/admin/items')
    ]);

    const claims = claimData.claims || [];
    const items = itemData.items || [];

    $('#dashboard-content').innerHTML = `
      <h3>Platform statistics</h3>

      <div class="dashboard-list">
        ${Object.entries(stats).map(([key, value]) => `
          <div class="dashboard-row">
            <span>
              ${escapeHtml(key.replace(/[A-Z]/g, x => ` ${x.toLowerCase()}`))}
            </span>
            <b>${escapeHtml(value)}</b>
          </div>
        `).join('')}
      </div>

      <h3>Claims</h3>

      <div class="dashboard-list">
        ${claims.map(claim => `
          <div class="dashboard-row">
            <span>
              ${escapeHtml(claim.item?.name || 'Item')}

              <small>
                ${escapeHtml(claim.claimant?.name || 'Student')}
                · ${escapeHtml(claim.status)}
              </small>
            </span>

            ${claim.status === 'pending' ? `
              <span>
                <button
                  data-review-claim="${escapeHtml(claim._id)}"
                  data-status="approved">
                  Approve
                </button>

                <button
                  data-review-claim="${escapeHtml(claim._id)}"
                  data-status="rejected">
                  Reject
                </button>
              </span>
            ` : ''}
          </div>
        `).join('') || '<div class="dashboard-row">No claims yet.</div>'}
      </div>

      <h3>Listings</h3>

      <div class="dashboard-list">
        ${items.map(item => `
          <div class="dashboard-row">
            <span>
              ${escapeHtml(item.name)}

              <small>
                ${escapeHtml(item.owner?.name || '')}
                · ${escapeHtml(item.status)}
              </small>
            </span>

            <select data-item-status="${escapeHtml(item._id)}">
              <option value="open" ${item.status === 'open' ? 'selected' : ''}>open</option>
              <option value="claimed" ${item.status === 'claimed' ? 'selected' : ''}>claimed</option>
              <option value="returned" ${item.status === 'returned' ? 'selected' : ''}>returned</option>
              <option value="closed" ${item.status === 'closed' ? 'selected' : ''}>closed</option>
            </select>
          </div>
        `).join('') || '<div class="dashboard-row">No listings yet.</div>'}
      </div>
    `;

  } catch (err) {
    $('#dashboard-content').innerHTML =
      `<p>${escapeHtml(err.message)}</p>`;
  }
}

// -------------------- CLICK EVENTS --------------------

document.addEventListener('click', async event => {
  const target = event.target;

  const auth = target.closest('[data-open-auth]');

  if (auth) {
    return openAuth(auth.dataset.openAuth);
  }

  const report = target.closest('[data-open-report]');

  if (report) {
    return openReport(report.dataset.openReport);
  }

  const close = target.closest('[data-close]');

  if (close) {
    close.closest('dialog').close();
    return;
  }

  const switchMode = target.closest('[data-auth-mode]');

  if (switchMode) {
    return openAuth(switchMode.dataset.authMode);
  }

  if (target.closest('#open-dashboard')) {
    return showDashboard();
  }

  if (target.closest('#open-admin')) {
    return showAdmin();
  }

  // LOGOUT

  if (target.closest('#logout')) {
    try {
      await api('/api/auth/logout', { method: 'POST' });

      state.user = null;
      updateNavigation();

      toast('You are logged out.');

      await loadItems();
    } catch (err) {
      toast(err.message);
    }

    return;
  }

  // OPEN CLAIM DIALOG

  const claim = target.closest('[data-claim]');

  if (claim) {
    if (!state.user) {
      openAuth('login');
      toast('Log in to submit a claim.');
      return;
    }

    $('#claim-item-name').textContent = claim.dataset.name;
    $('#claim-form [name=itemId]').value = claim.dataset.claim;
    $('#claim-message').textContent = '';

    $('#claim-dialog').showModal();
    return;
  }

  // LOAD MORE

  if (target.closest('#load-more')) {
    await loadItems(true);
    return;
  }

  // DASHBOARD TABS

  const tab = target.closest('[data-tab]');

  if (tab) {
    $$('.dashboard-tabs button').forEach(button => {
      button.classList.toggle('active', button === tab);
    });

    const kind = tab.dataset.tab;

    const rows = JSON.parse(
      $('#dashboard-content').dataset[kind] || '[]'
    );

    if (kind === 'received') {
      $('#dashboard-list').innerHTML =
        receivedClaimRows(rows);
    } else {
      $('#dashboard-list').innerHTML =
        dashboardRows(rows, kind === 'listings' ? 'item' : 'claim');
    }

    return;
  }

  // DELETE OWN LISTING

  const del = target.closest('[data-delete-item]');

  if (del) {
    if (!confirm('Are you sure you want to delete this listing?')) {
      return;
    }

    try {
      await api(`/api/items/${del.dataset.deleteItem}`, {
        method: 'DELETE'
      });

      toast('Listing deleted.');

      await showDashboard();
      await loadItems();

    } catch (err) {
      toast(err.message);
    }

    return;
  }

  // OWNER APPROVES OR REJECTS CLAIM

  const ownerReview = target.closest('[data-owner-review]');

  if (ownerReview) {
    const claimId = ownerReview.dataset.ownerReview;
    const status = ownerReview.dataset.status;

    if (!confirm(`Are you sure you want to ${status} this claim?`)) {
      return;
    }

    try {
      await api(`/api/claims/${claimId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      toast(`Claim ${status} successfully!`);

      await showDashboard();
      await loadItems();

    } catch (err) {
      toast(err.message);
    }

    return;
  }

  // ADMIN REVIEWS CLAIM

  const review = target.closest('[data-review-claim]');

  if (review) {
    const claimId = review.dataset.reviewClaim;
    const status = review.dataset.status;

    if (!confirm(`Are you sure you want to ${status} this claim?`)) {
      return;
    }

    try {
      await api(`/api/admin/claims/${claimId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      toast(`Claim ${status}.`);

      await showAdmin();
      await loadItems();

    } catch (err) {
      toast(err.message);
    }
  }
});

// -------------------- SELECT CHANGE EVENTS --------------------

document.addEventListener('change', async event => {
  if (event.target.matches('[data-item-status]')) {
    const select = event.target;

    try {
      await api(
        `/api/admin/items/${select.dataset.itemStatus}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: select.value
          })
        }
      );

      toast('Item status updated.');

      await showAdmin();
      await loadItems();

    } catch (err) {
      toast(err.message);
    }
  }
});

// -------------------- LOGIN AND REGISTER --------------------

$('#auth-form').addEventListener('submit', async event => {
  event.preventDefault();

  const formElement = event.currentTarget;
  const form = new FormData(formElement);
  const mode = formElement.dataset.mode;

  try {
    const data = await api(
      `/api/auth/${mode === 'register' ? 'register' : 'login'}`,
      {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(form))
      }
    );

    state.user = data.user;

    updateNavigation();

    $('#auth-dialog').close();
    formElement.reset();

    toast(
      `Welcome${mode === 'register' ? ' to the community' : ' back'}, ${state.user.name.split(' ')[0]}!`
    );

    await loadItems();

  } catch (err) {
    toast(err.message);
  }
});

// -------------------- REPORT FORM --------------------

$('#report-form').addEventListener('submit', async event => {
  event.preventDefault();

  const formElement = event.currentTarget;
  const form = Object.fromEntries(new FormData(formElement));

  $('#report-message').textContent = '';

  try {
    await api('/api/items', {
      method: 'POST',
      body: JSON.stringify(form)
    });

    $('#report-dialog').close();

    toast('Your listing is on the board.');

    formElement.reset();

    await loadItems();

  } catch (err) {
    $('#report-message').textContent = err.message;
  }
});

// -------------------- CLAIM FORM --------------------

$('#claim-form').addEventListener('submit', async event => {
  event.preventDefault();

  const formElement = event.currentTarget;
  const form = Object.fromEntries(new FormData(formElement));

  $('#claim-message').textContent = '';

  try {
    await api(`/api/items/${form.itemId}/claims`, {
      method: 'POST',
      body: JSON.stringify({
        message: form.message
      })
    });

    $('#claim-dialog').close();

    formElement.reset();

    toast('Your claim has been sent to the item reporter.');

  } catch (err) {
    $('#claim-message').textContent = err.message;
  }
});

// -------------------- FILTERS --------------------

[
  'type-filter',
  'category-filter',
  'location-filter',
  'sort-filter'
].forEach(id => {
  $(`#${id}`).addEventListener('change', () => loadItems());
});

$('#search-input').addEventListener('input', () => {
  clearTimeout(state.queryTimer);

  state.queryTimer = setTimeout(() => loadItems(), 320);
});

document.addEventListener('keydown', event => {
  if (
    event.key === 'Enter' &&
    event.target === $('#search-input')
  ) {
    event.preventDefault();
    loadItems();
  }
});

// -------------------- CLOSE DIALOGS --------------------

document.addEventListener('click', event => {
  if (event.target.tagName === 'DIALOG') {
    event.target.close();
  }
});

// -------------------- INITIALIZE APPLICATION --------------------

async function init() {
  try {
    const meta = await api('/api/meta');

    fillOptions(
      $('#category-filter'),
      meta.categories,
      'All categories'
    );

    fillOptions(
      $('#location-filter'),
      meta.locations,
      'All locations'
    );

    fillOptions(
      $('#report-category'),
      meta.categories
    );

    fillOptions(
      $('#report-location'),
      meta.locations
    );

  } catch (err) {
    console.error('Could not load portal settings:', err);
  }

  await refreshSession();
  await loadItems();
}

init();
