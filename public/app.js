const API_URL = '/api/notes';

// State
let currentPage = 1;
const limit = 5;
let currentSearch = '';
let totalPages = 1;
let searchTimer = null;

// DOM elements
const noteForm = document.getElementById('noteForm');
const formTitle = document.getElementById('formTitle');
const noteIdInput = document.getElementById('noteId');
const titleInput = document.getElementById('title');
const contentInput = document.getElementById('content');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');

const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const notesList = document.getElementById('notesList');
const totalCountBadge = document.getElementById('totalCountBadge');
const statusMessage = document.getElementById('statusMessage');

const prevPageBtn = document.getElementById('prevPageBtn');
const nextPageBtn = document.getElementById('nextPageBtn');
const pageInfo = document.getElementById('pageInfo');

// Show temporary feedback message
function showStatus(message, type = 'success') {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
  clearTimeout(showStatus._timer);
  showStatus._timer = setTimeout(() => {
    statusMessage.className = 'status-message hidden';
  }, 3500);
}

// Format ISO timestamp into a readable local date/time
function formatDate(isoString) {
  return new Date(isoString).toLocaleString();
}

// Fetch and render notes from the API
async function fetchNotes() {
  try {
    const params = new URLSearchParams({
      page: currentPage,
      limit,
    });
    if (currentSearch) {
      params.set('search', currentSearch);
    }

    const res = await fetch(`${API_URL}?${params.toString()}`);
    const result = await res.json();

    if (!result.success) {
      showStatus(result.message || 'Failed to load notes', 'error');
      return;
    }

    const { notes, total, page, totalPages: pages } = result.data;
    totalPages = Math.max(1, pages);
    currentPage = page;

    totalCountBadge.textContent = `${total} ${total === 1 ? 'Note' : 'Notes'}`;
    renderNotes(notes);
    updatePagination();
  } catch (err) {
    showStatus('Could not reach the server. Is it running?', 'error');
  }
}

// Render note cards safely using textContent (prevents XSS)
function renderNotes(notes) {
  notesList.innerHTML = '';

  if (notes.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = currentSearch
      ? `No notes matched "${currentSearch}".`
      : 'No notes yet. Create your first note on the left!';
    notesList.appendChild(empty);
    return;
  }

  notes.forEach((note) => {
    const card = document.createElement('article');
    card.className = 'note-card';

    const header = document.createElement('div');
    header.className = 'note-header';

    const titleEl = document.createElement('h3');
    titleEl.className = 'note-title';
    titleEl.textContent = note.title;

    const actions = document.createElement('div');
    actions.className = 'note-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-secondary btn-sm';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => startEdit(note));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-danger btn-sm';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => handleDelete(note._id, note.title));

    actions.append(editBtn, deleteBtn);
    header.append(titleEl, actions);

    const contentEl = document.createElement('p');
    contentEl.className = 'note-content';
    contentEl.textContent = note.content;

    const meta = document.createElement('div');
    meta.className = 'note-meta';

    const createdSpan = document.createElement('span');
    createdSpan.textContent = `Created: ${formatDate(note.createdAt)}`;

    const updatedSpan = document.createElement('span');
    updatedSpan.textContent = `Updated: ${formatDate(note.updatedAt)}`;

    meta.append(createdSpan, updatedSpan);
    card.append(header, contentEl, meta);
    notesList.appendChild(card);
  });
}

function updatePagination() {
  pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
  prevPageBtn.disabled = currentPage <= 1;
  nextPageBtn.disabled = currentPage >= totalPages;
}

// Switch form into Edit mode
function startEdit(note) {
  noteIdInput.value = note._id;
  titleInput.value = note.title;
  contentInput.value = note.content;
  formTitle.textContent = 'Edit Note';
  submitBtn.textContent = 'Update Note';
  cancelEditBtn.classList.remove('hidden');
  titleInput.focus();
}

// Reset form back to Create mode
function resetForm() {
  noteForm.reset();
  noteIdInput.value = '';
  formTitle.textContent = 'Create a Note';
  submitBtn.textContent = 'Save Note';
  cancelEditBtn.classList.add('hidden');
}

// Handle Create or Update form submission
noteForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = noteIdInput.value;
  const payload = {
    title: titleInput.value.trim(),
    content: contentInput.value.trim(),
  };

  try {
    const isEdit = Boolean(id);
    const res = await fetch(isEdit ? `${API_URL}/${id}` : API_URL, {
      method: isEdit ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const result = await res.json();
    if (!result.success) {
      showStatus(result.message || 'Validation failed', 'error');
      return;
    }

    showStatus(result.message);
    resetForm();
    if (!isEdit) {
      currentPage = 1; // Show newest note at the top
    }
    fetchNotes();
  } catch (err) {
    showStatus('Request failed. Please try again.', 'error');
  }
});

// Handle Delete
async function handleDelete(id, title) {
  if (!confirm(`Delete "${title}"?`)) {
    return;
  }

  try {
    const res = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
    const result = await res.json();

    if (!result.success) {
      showStatus(result.message || 'Failed to delete note', 'error');
      return;
    }

    // If the note being edited was deleted, reset the form
    if (noteIdInput.value === id) {
      resetForm();
    }

    showStatus(result.message);
    if (currentPage > 1 && notesList.children.length === 1) {
      currentPage -= 1;
    }
    fetchNotes();
  } catch (err) {
    showStatus('Failed to delete note.', 'error');
  }
}

cancelEditBtn.addEventListener('click', resetForm);

// Debounced live search
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    currentSearch = searchInput.value.trim();
    currentPage = 1;
    fetchNotes();
  }, 250);
});

clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  currentSearch = '';
  currentPage = 1;
  fetchNotes();
});

prevPageBtn.addEventListener('click', () => {
  if (currentPage > 1) {
    currentPage -= 1;
    fetchNotes();
  }
});

nextPageBtn.addEventListener('click', () => {
  if (currentPage < totalPages) {
    currentPage += 1;
    fetchNotes();
  }
});

// Initial load
fetchNotes();
