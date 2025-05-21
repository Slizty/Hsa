document.addEventListener('DOMContentLoaded', function () {
  // Elements
  const usersTableBody = document.getElementById('usersTableBody');
  const createUserBtn = document.getElementById('createUserBtn');
  const createUserModal = document.getElementById('createUserModal');
  const editUserModal = document.getElementById('editUserModal');
  const deleteConfirmModal = document.getElementById('deleteConfirmModal');
  const createUserForm = document.getElementById('createUserForm');
  const editUserForm = document.getElementById('editUserForm');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
  const searchInput = document.getElementById('searchInput');
  const prevPageBtn = document.getElementById('prevPage');
  const nextPageBtn = document.getElementById('nextPage');
  const pageInfo = document.getElementById('pageInfo');

  // Close modal buttons
  const closeButtons = document.querySelectorAll('.close-modal, .cancel-btn');

  // Pagination state
  let currentPage = 1;
  let totalPages = 1;
  let usersPerPage = 10;
  let allUsers = [];
  let filteredUsers = [];

  // Open create user modal
  createUserBtn.addEventListener('click', function () {
    createUserForm.reset();
    openModal(createUserModal);
  });

  // Close modals when clicking close button or cancel
  closeButtons.forEach((button) => {
    button.addEventListener('click', function () {
      const modal = this.closest('.modal');
      closeModal(modal);
    });
  });

  // Close modal when clicking outside
  window.addEventListener('click', function (event) {
    if (event.target.classList.contains('modal')) {
      closeModal(event.target);
    }
  });

  // Handle create user form submission
  createUserForm.addEventListener('submit', function (e) {
    e.preventDefault();

    // Get form data
    const formData = {
      username: document.getElementById('username').value,
      role: document.getElementById('role').value,
      password: document.getElementById('password').value,
      passwordConfirm: document.getElementById('passwordConfirm').value,
    };

    // Validate passwords match
    if (formData.password !== formData.passwordConfirm) {
      showMessage('Passwords do not match', 'error');
      return;
    }

    // Send API request to create user
    fetch('/hsa/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(formData),
    })
      .then((response) => {
        if (!response.ok) {
          return response.json().then((err) => {
            throw err;
          });
        }
        return response.json();
      })
      .then((data) => {
        showMessage('User created successfully', 'success');
        closeModal(createUserModal);
        fetchUsers(); // Refresh user list
      })
      .catch((error) => {
        showMessage(error.message || 'Error creating user', 'error');
      });
  });

  // Handle edit user form submission
  editUserForm.addEventListener('submit', function (e) {
    e.preventDefault();

    const userId = document.getElementById('editUserId').value;
    const formData = {
      username: document.getElementById('editUsername').value,
      role: document.getElementById('editRole').value,
    };

    // Send API request to update user
    fetch(`/hsa/users/${userId}/adjust`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(formData),
    })
      .then((response) => {
        if (!response.ok) {
          return response.json().then((err) => {
            throw err;
          });
        }
        return response.json();
      })
      .then((data) => {
        showMessage('User updated successfully', 'success');
        closeModal(editUserModal);
        fetchUsers(); // Refresh user list
      })
      .catch((error) => {
        showMessage(error.message || 'Error updating user', 'error');
      });
  });

  // Handle delete user confirmation
  confirmDeleteBtn.addEventListener('click', function () {
    const userId = document.getElementById('deleteUserId').value;

    // Send API request to delete user
    fetch(`/hsa/users/${userId}/adjust`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Error deleting user');
        }
        showMessage('User deleted successfully', 'success');
        closeModal(deleteConfirmModal);
        fetchUsers(); // Refresh user list
      })
      .catch((error) => {
        showMessage(error.message || 'Error deleting user', 'error');
      });
  });

  // Search functionality
  searchInput.addEventListener('input', function () {
    const searchTerm = this.value.toLowerCase();
    filteredUsers = allUsers.filter((user) =>
      user.username.toLowerCase().includes(searchTerm)
    );
    currentPage = 1;
    renderUsers();
  });

  // Pagination handlers
  prevPageBtn.addEventListener('click', function () {
    if (currentPage > 1) {
      currentPage--;
      renderUsers();
    }
  });

  nextPageBtn.addEventListener('click', function () {
    if (currentPage < totalPages) {
      currentPage++;
      renderUsers();
    }
  });

  // Fetch users from API
  function fetchUsers() {
    fetch('/hsa/users')
      .then((response) => {
        if (!response.ok) {
          throw new Error('Failed to fetch users');
        }
        return response.json();
      })
      .then((data) => {
        allUsers = data.data;
        filteredUsers = [...allUsers];
        renderUsers();
      })
      .catch((error) => {
        showMessage(error.message || 'Error fetching users', 'error');
        usersTableBody.innerHTML =
          '<tr><td colspan="3">Failed to load users</td></tr>';
      });
  }

  // Render users table
  function renderUsers() {
    // Calculate total pages
    totalPages = Math.ceil(filteredUsers.length / usersPerPage);

    // Update pagination info
    pageInfo.textContent = `Page ${currentPage} of ${totalPages || 1}`;

    // Enable/disable pagination buttons
    prevPageBtn.disabled = currentPage <= 1;
    nextPageBtn.disabled = currentPage >= totalPages;

    // Get current page users
    const startIndex = (currentPage - 1) * usersPerPage;
    const endIndex = startIndex + usersPerPage;
    const currentUsers = filteredUsers.slice(startIndex, endIndex);

    // Clear table
    usersTableBody.innerHTML = '';

    // If no users
    if (currentUsers.length === 0) {
      usersTableBody.innerHTML = '<tr><td colspan="3">No users found</td></tr>';
      return;
    }

    // Add users to table
    currentUsers.forEach((user) => {
      const row = document.createElement('tr');

      // Username cell
      const usernameCell = document.createElement('td');
      usernameCell.textContent = user.username;
      row.appendChild(usernameCell);

      // Role cell
      const roleCell = document.createElement('td');
      roleCell.textContent = user.role === 'mo' ? 'Admin (MO)' : 'User';
      row.appendChild(roleCell);

      // Actions cell
      const actionsCell = document.createElement('td');
      actionsCell.className = 'actions';

      // Edit button
      const editBtn = document.createElement('button');
      editBtn.className = 'btn edit-btn';
      editBtn.innerHTML = '<i class="fas fa-edit"></i>';
      editBtn.title = 'Edit User';
      editBtn.addEventListener('click', () => openEditModal(user));
      actionsCell.appendChild(editBtn);

      // Delete button
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn delete-btn';
      deleteBtn.innerHTML = '<i class="fas fa-trash"></i>';
      deleteBtn.title = 'Delete User';
      deleteBtn.addEventListener('click', () => openDeleteModal(user._id));
      actionsCell.appendChild(deleteBtn);

      row.appendChild(actionsCell);
      usersTableBody.appendChild(row);
    });
  }

  // Open edit modal and populate with user data
  function openEditModal(user) {
    document.getElementById('editUserId').value = user._id;
    document.getElementById('editUsername').value = user.username;
    document.getElementById('editRole').value = user.role;
    openModal(editUserModal);
  }

  // Open delete confirmation modal
  function openDeleteModal(userId) {
    document.getElementById('deleteUserId').value = userId;
    openModal(deleteConfirmModal);
  }

  // Open modal
  function openModal(modal) {
    modal.style.display = 'block';
    setTimeout(() => {
      modal.classList.add('show');
    }, 10);
  }

  // Close modal
  function closeModal(modal) {
    modal.classList.remove('show');
    setTimeout(() => {
      modal.style.display = 'none';
    }, 300);
  }

  // Show message notification
  function showMessage(message, type) {
    // Create message element
    const messageElement = document.createElement('div');
    messageElement.className = `message ${type}`;
    messageElement.textContent = message;

    // Add to body
    document.body.appendChild(messageElement);

    // Show message
    setTimeout(() => {
      messageElement.classList.add('show');
    }, 10);

    // Remove after 3 seconds
    setTimeout(() => {
      messageElement.classList.remove('show');
      setTimeout(() => {
        messageElement.remove();
      }, 300);
    }, 3000);
  }

  // Initialize - fetch users
  fetchUsers();
});
