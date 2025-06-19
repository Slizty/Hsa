document.addEventListener('DOMContentLoaded', function () {
  // API base URL - change this to your actual API URL when integrating
  const API_BASE_URL = '/hsa';

  // DOM Elements
  const viewAllBtn = document.getElementById('view-all-btn');
  const addContractorBtn = document.getElementById('add-contractor-btn');
  const contractorsList = document.getElementById('contractors-list');
  const contractorFormPanel = document.getElementById('contractor-form-panel');
  const contractorDetails = document.getElementById('contractor-details');
  const contractorForm = document.getElementById('contractor-form');
  const formTitle = document.getElementById('form-title');
  const contractorIdInput = document.getElementById('contractor-id');
  const contractorNameInput = document.getElementById('contractor-name');
  const contractorDuesInput = document.getElementById('contractor-dues');
  const equipmentList = document.getElementById('equipment-list');
  const addEquipmentBtn = document.getElementById('add-equipment-btn');
  const cancelBtn = document.getElementById('cancel-btn');
  const editContractorBtn = document.getElementById('edit-contractor-btn');
  const deleteContractorBtn = document.getElementById('delete-contractor-btn');
  const searchContractorInput = document.getElementById('search-contractor');
  const contractorsContainer = document.getElementById('contractors-container');
  const equipmentItemTemplate = document.getElementById(
    'equipment-item-template'
  );
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modal-title');
  const modalMessage = document.getElementById('modal-message');
  const modalConfirmBtn = document.getElementById('modal-confirm');
  const modalCancelBtn = document.getElementById('modal-cancel');
  const closeModalBtn = document.querySelector('.close-modal');
  const contractorModal = document.getElementById('contractor-modal');
  const viewContractorModal = document.getElementById('view-contractor-modal');
  const deleteConfirmationModal = document.getElementById(
    'delete-confirmation-modal'
  );
  const deleteEquipmentConfirmationModal = document.getElementById(
    'delete-equipment-confirmation-modal'
  );
  const contractorsTableBody = document.getElementById(
    'contractors-table-body'
  );

  // Delete confirmation elements
  const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
  const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
  const confirmDeleteEquipmentBtn = document.getElementById(
    'confirm-delete-equipment-btn'
  );
  const cancelDeleteEquipmentBtn = document.getElementById(
    'cancel-delete-equipment-btn'
  );

  // Add new DOM elements for equipment edit modal
  const equipmentEditModal = document.getElementById('equipment-edit-modal');
  const equipmentEditForm = document.getElementById('equipment-edit-form');
  const editEquipmentName = document.getElementById('edit-equipment-name');
  const editEquipmentType = document.getElementById('edit-equipment-type');
  const editEquipmentRate = document.getElementById('edit-equipment-rate');
  const editRateLabel = document.getElementById('edit-rate-label');
  const editEquipmentIndex = document.getElementById('edit-equipment-index');
  const cancelEquipmentEditBtn = document.getElementById(
    'cancel-equipment-edit'
  );

  // Global Variables
  let currentContractor = null;
  let equipmentToDelete = null;

  // Initialization
  loadContractors();

  // Event Listeners
  viewAllBtn.addEventListener('click', showContractorsList);
  addContractorBtn.addEventListener('click', showAddContractorForm);
  contractorForm.addEventListener('submit', handleContractorFormSubmit);
  cancelBtn.addEventListener('click', cancelFormEdit);
  addEquipmentBtn.addEventListener('click', addEquipmentItem);
  editContractorBtn.addEventListener('click', handleEditContractor);
  deleteContractorBtn.addEventListener('click', confirmDeleteContractor);
  searchContractorInput.addEventListener('input', handleSearch);
  closeModalBtn.addEventListener('click', closeModal);
  modalCancelBtn.addEventListener('click', closeModal);
  confirmDeleteBtn.addEventListener('click', confirmDelete);
  cancelDeleteBtn.addEventListener('click', () => {
    deleteConfirmationModal.style.display = 'none';
  });
  confirmDeleteEquipmentBtn.addEventListener('click', confirmDeleteEquipment);
  cancelDeleteEquipmentBtn.addEventListener('click', () => {
    deleteEquipmentConfirmationModal.style.display = 'none';
  });

  // Add event listeners for equipment edit modal
  equipmentEditForm.addEventListener('submit', handleEquipmentEditSubmit);
  document
    .querySelector('#equipment-edit-modal .close-modal')
    .addEventListener('click', closeEquipmentEditModal);
  cancelEquipmentEditBtn.addEventListener('click', closeEquipmentEditModal);

  // Close modals on X click or outside click
  document.querySelectorAll('.close').forEach((btn) => {
    btn.addEventListener('click', () => {
      contractorModal.style.display = 'none';
      viewContractorModal.style.display = 'none';
      deleteConfirmationModal.style.display = 'none';
      deleteEquipmentConfirmationModal.style.display = 'none';
    });
  });

  window.addEventListener('click', (e) => {
    if (e.target === modal) modal.style.display = 'none';
    if (e.target === viewContractorModal)
      viewContractorModal.style.display = 'none';
    if (e.target === deleteConfirmationModal)
      deleteConfirmationModal.style.display = 'none';
    if (e.target === deleteEquipmentConfirmationModal)
      deleteEquipmentConfirmationModal.style.display = 'none';
    if (e.target === equipmentEditModal) closeEquipmentEditModal();
  });

  // Functions

  /**
   * Load all contractors from API
   */
  async function loadContractors() {
    try {
      const response = await fetch(`${API_BASE_URL}/contractors`);
      if (!response.ok) throw new Error('Failed to load contractors');

      const data = await response.json();
      renderContractorsList(data.data.contractors || data.data);
    } catch (error) {
      console.error('Error loading contractors:', error);
      contractorsContainer.innerHTML = `
                <div class="error-message" style="display:block">
                    Failed to load contractors. Please try again later.
                </div>
            `;
    }
  }

  /**
   * Render the list of contractors
   */
  function renderContractorsList(contractors) {
    contractorsContainer.innerHTML = '';

    if (!contractors || contractors.length === 0) {
      contractorsContainer.innerHTML = '<p>No contractors found.</p>';
      return;
    }

    contractors.forEach((contractor) => {
      const card = document.createElement('div');
      card.className = 'contractor-card';
      card.dataset.id = contractor._id;

      const equipmentCount = contractor.equipment
        ? contractor.equipment.length
        : 0;

      card.innerHTML = `
                <h3>${contractor.name}</h3>
                <p><strong>Dues:</strong> $${contractor.dues.toFixed(2)}</p>
                <p><strong>Equipment:</strong> ${equipmentCount}</p>
                <div class="equipment-badges">
                    ${
                      contractor.equipment
                        ? contractor.equipment
                            .slice(0, 3)
                            .map(
                              (eq) =>
                                `<span class="equipment-badge">${eq.name}</span>`
                            )
                            .join('')
                        : ''
                    }
                    ${
                      equipmentCount > 3
                        ? `<span class="equipment-badge">+${
                            equipmentCount - 3
                          } more</span>`
                        : ''
                    }
                </div>
            `;

      card.addEventListener('click', () =>
        loadContractorDetails(contractor._id)
      );
      contractorsContainer.appendChild(card);
    });
  }

  /**
   * Load details for a specific contractor
   */
  async function loadContractorDetails(contractorId) {
    try {
      const response = await fetch(
        `${API_BASE_URL}/contractors/${contractorId}`
      );
      if (!response.ok) throw new Error('Failed to load contractor details');

      const data = await response.json();
      const contractor = data.data.contractor || data.data;

      currentContractor = contractor;
      displayContractorDetails(contractor);
      showPanel(contractorDetails);

      // Update active state on sidebar
      setActiveButton(null);
    } catch (error) {
      console.error('Error loading contractor details:', error);
      showMessage('Failed to load contractor details. Please try again.');
    }
  }

  /**
   * Display contractor details in the details view
   */
  function displayContractorDetails(contractor) {
    document.getElementById('detail-contractor-name').textContent =
      contractor.name;
    document.getElementById('detail-dues').textContent =
      contractor.dues.toFixed(2);

    const createdDate = new Date(contractor.createdAt).toLocaleDateString();
    document.getElementById('detail-created').textContent = createdDate;

    const detailEquipment = document.getElementById('detail-equipment');
    detailEquipment.innerHTML = `
            <div class="equipment-table-row equipment-table-header">
                <div>Name</div>
                <div>Type</div>
                <div>Rate</div>
            </div>
        `;

    if (contractor.equipment && contractor.equipment.length > 0) {
      contractor.equipment.forEach((item, index) => {
        const rate = item.type === 'equipment' ? item.daily : item.price;
        const rateLabel = item.type === 'equipment' ? 'Daily Rate' : 'Price';

        const row = document.createElement('div');
        row.className = 'equipment-table-row';
        row.innerHTML = `
                    <div>${item.name}</div>
                    <div>${item.type}</div>
                    <div>$${
                      rate ? rate.toFixed(2) : '0.00'
                    } <small>(${rateLabel})</small></div>
                `;

        // Add edit button for each equipment item
        const editBtn = document.createElement('button');
        editBtn.className = 'equipment-edit-btn';
        editBtn.textContent = 'Edit';
        editBtn.onclick = (e) => {
          e.stopPropagation();
          showEquipmentEditModal(contractor._id, index, item);
        };

        row.appendChild(editBtn);
        detailEquipment.appendChild(row);
      });
    } else {
      detailEquipment.innerHTML += `
                <div class="equipment-table-row">
                    <div colspan="3">No equipment available</div>
                </div>
            `;
    }
  }

  /**
   * Show equipment edit modal for updating a specific equipment item
   */
  function showEquipmentEditModal(contractorId, equipmentIndex, equipment) {
    editEquipmentIndex.value = equipmentIndex;
    editEquipmentName.value = equipment.name;
    editEquipmentType.value = equipment.type;

    // Update rate label and value based on type
    if (equipment.type === 'equipment') {
      editRateLabel.textContent = 'Daily Rate:';
      editEquipmentRate.value = equipment.daily || 0;
    } else {
      editRateLabel.textContent = 'Price:';
      editEquipmentRate.value = equipment.price || 0;
    }

    // Show modal
    equipmentEditModal.style.display = 'block';
  }

  function closeEquipmentEditModal() {
    equipmentEditModal.style.display = 'none';
  }

  async function handleEquipmentEditSubmit(e) {
    e.preventDefault();

    if (!currentContractor) return;

    const equipmentIndex = parseInt(editEquipmentIndex.value);
    const updatedEquipment = {
      name: editEquipmentName.value,
      type: editEquipmentType.value,
      [editEquipmentType.value === 'equipment' ? 'daily' : 'price']: parseFloat(
        editEquipmentRate.value
      ),
    };

    try {
      const response = await fetch(
        `${API_BASE_URL}/contractors/${currentContractor._id}/equipment/${equipmentIndex}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ equipment: updatedEquipment }),
        }
      );

      if (!response.ok) throw new Error('Failed to update equipment');

      // Update the current contractor's equipment
      currentContractor.equipment[equipmentIndex] = updatedEquipment;

      // Refresh the display
      displayContractorDetails(currentContractor);

      // Close modal
      closeEquipmentEditModal();

      showMessage('Equipment updated successfully', 'success');
    } catch (error) {
      console.error('Error updating equipment:', error);
      showMessage('Failed to update equipment. Please try again.');
    }
  }

  // Update editEquipmentType change handler
  editEquipmentType.addEventListener('change', function () {
    editRateLabel.textContent =
      this.value === 'equipment' ? 'Daily Rate:' : 'Price:';
  });

  /**
   * Show a modal for contractor deletion confirmation
   */
  function confirmDeleteContractor() {
    if (!currentContractor) return;

    modalTitle.textContent = 'Delete Contractor';
    modalMessage.textContent = `Are you sure you want to delete ${currentContractor.name}? This action cannot be undone.`;

    modalConfirmBtn.onclick = () => deleteContractor(currentContractor._id);
    openModal();
  }

  /**
   * Delete a contractor by ID
   */
  async function deleteContractor(contractorId) {
    try {
      const response = await fetch(
        `${API_BASE_URL}/contractors/${contractorId}`,
        {
          method: 'DELETE',
        }
      );

      if (!response.ok) throw new Error('Failed to delete contractor');

      closeModal();
      showContractorsList();
      loadContractors();
      showMessage('Contractor successfully deleted', 'success');
    } catch (error) {
      console.error('Error deleting contractor:', error);
      closeModal();
      showMessage('Failed to delete contractor. Please try again.');
    }
  }

  /**
   * Handle edit contractor button click
   */
  function handleEditContractor() {
    if (!currentContractor) return;

    showEditContractorForm(currentContractor);
  }

  /**
   * Show the edit form for a contractor
   */
  function showEditContractorForm(contractor) {
    formTitle.textContent = `Edit ${contractor.name}`;
    contractorIdInput.value = contractor._id;
    contractorNameInput.value = contractor.name;
    contractorDuesInput.value = contractor.dues;

    // Clear existing equipment items
    equipmentList.innerHTML = '';

    // Add equipment items
    if (contractor.equipment && contractor.equipment.length > 0) {
      contractor.equipment.forEach((item) => {
        addEquipmentItem(null, item);
      });
    }

    showPanel(contractorFormPanel);
    setActiveButton(null);
  }

  /**
   * Handle contractor form submission (create or update)
   */
  async function handleContractorFormSubmit(e) {
    e.preventDefault();

    const contractorId = contractorIdInput.value;
    const isEdit = !!contractorId;

    const formData = {
      name: contractorNameInput.value,
      dues: parseFloat(contractorDuesInput.value) || 0,
      equipment: [],
    };

    // Collect equipment data
    const equipmentItems = equipmentList.querySelectorAll('.equipment-item');
    equipmentItems.forEach((item) => {
      const name = item.querySelector('.equipment-name').value;
      const type = item.querySelector('.equipment-type').value;
      const rateValue =
        parseFloat(item.querySelector('.equipment-rate').value) || 0;

      // Set either daily or price based on the type
      const equipment = {
        name,
        type,
      };

      if (type === 'equipment') {
        equipment.daily = rateValue;
      } else {
        equipment.price = rateValue;
      }

      formData.equipment.push(equipment);
    });

    try {
      const url = isEdit
        ? `${API_BASE_URL}/contractors/${contractorId}`
        : `${API_BASE_URL}/contractors`;

      const method = isEdit ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok)
        throw new Error(`Failed to ${isEdit ? 'update' : 'create'} contractor`);

      const data = await response.json();

      // If editing, update current contractor and show details
      if (isEdit) {
        currentContractor = data.data.contractor || data.data;
        displayContractorDetails(currentContractor);
        showPanel(contractorDetails);
      } else {
        // If creating new, go back to list view
        showContractorsList();
      }

      // Reload the contractors list
      loadContractors();
      showMessage(
        `Contractor successfully ${isEdit ? 'updated' : 'created'}`,
        'success'
      );
    } catch (error) {
      console.error(
        `Error ${isEdit ? 'updating' : 'creating'} contractor:`,
        error
      );
      showMessage(
        `Failed to ${
          isEdit ? 'update' : 'create'
        } contractor. Please try again.`
      );
    }
  }

  /**
   * Add a new equipment item to the form
   */
  function addEquipmentItem(e, existingItem = null) {
    const clone = document.importNode(equipmentItemTemplate.content, true);
    const equipmentItem = clone.querySelector('.equipment-item');

    // Set values if editing existing item
    if (existingItem) {
      equipmentItem.querySelector('.equipment-name').value = existingItem.name;
      equipmentItem.querySelector('.equipment-type').value = existingItem.type;

      const rateInput = equipmentItem.querySelector('.equipment-rate');
      const rateLabel = equipmentItem.querySelector('.rate-label');

      if (existingItem.type === 'equipment') {
        rateLabel.textContent = 'Daily Rate:';
        rateInput.value = existingItem.daily || 0;
      } else {
        rateLabel.textContent = 'Price:';
        rateInput.value = existingItem.price || 0;
      }

      // Disable type changing for existing items
      if (existingItem._id) {
        equipmentItem.querySelector('.equipment-type').disabled = true;
      }
    }

    // Add event listener for type change
    const typeSelect = equipmentItem.querySelector('.equipment-type');
    typeSelect.addEventListener('change', (e) => {
      const type = e.target.value;
      const rateLabel = e.target
        .closest('.equipment-item')
        .querySelector('.rate-label');
      rateLabel.textContent = type === 'equipment' ? 'Daily Rate:' : 'Price:';
    });

    // Add event listener for remove button
    const removeBtn = equipmentItem.querySelector('.remove-equipment-btn');
    removeBtn.addEventListener('click', () => {
      equipmentItem.remove();
    });

    equipmentList.appendChild(equipmentItem);
  }

  /**
   * Cancel form editing and return to appropriate view
   */
  function cancelFormEdit() {
    if (currentContractor) {
      showPanel(contractorDetails);
    } else {
      showContractorsList();
    }
  }

  /**
   * Show contractors list panel
   */
  function showContractorsList() {
    showPanel(contractorsList);
    setActiveButton(viewAllBtn);
    currentContractor = null;
  }

  /**
   * Show add contractor form
   */
  function showAddContractorForm() {
    formTitle.textContent = 'Add New Contractor';
    contractorForm.reset();
    contractorIdInput.value = '';
    equipmentList.innerHTML = '';

    showPanel(contractorFormPanel);
    setActiveButton(addContractorBtn);
    currentContractor = null;
  }

  /**
   * Show a specific panel and hide others
   */
  function showPanel(panel) {
    // Hide all panels
    const panels = document.querySelectorAll('.panel');
    panels.forEach((p) => p.classList.remove('active'));

    // Show the selected panel
    panel.classList.add('active');
  }

  /**
   * Set active state on sidebar button
   */
  function setActiveButton(button) {
    const buttons = document.querySelectorAll('.sidebar-btn');
    buttons.forEach((btn) => btn.classList.remove('active'));

    if (button) {
      button.classList.add('active');
    }
  }

  /**
   * Handle search input
   */
  function handleSearch() {
    const searchTerm = searchContractorInput.value.toLowerCase().trim();

    const contractorCards =
      contractorsContainer.querySelectorAll('.contractor-card');
    contractorCards.forEach((card) => {
      const name = card.querySelector('h3').textContent.toLowerCase();
      if (name.includes(searchTerm)) {
        card.style.display = 'block';
      } else {
        card.style.display = 'none';
      }
    });
  }

  /**
   * Show a message to the user
   */
  function showMessage(message, type = 'error') {
    // Create message element if it doesn't exist
    let messageEl = document.querySelector('.message-container');
    if (!messageEl) {
      messageEl = document.createElement('div');
      messageEl.className = 'message-container';
      document.body.appendChild(messageEl);

      // Style the message container
      messageEl.style.position = 'fixed';
      messageEl.style.top = '20px';
      messageEl.style.right = '20px';
      messageEl.style.padding = '10px 20px';
      messageEl.style.borderRadius = '4px';
      messageEl.style.zIndex = '1000';
      messageEl.style.boxShadow = '0 2px 10px rgba(0,0,0,0.2)';
    }

    // Set message type styling
    if (type === 'error') {
      messageEl.style.backgroundColor = '#f8d7da';
      messageEl.style.color = '#721c24';
      messageEl.style.border = '1px solid #f5c6cb';
    } else if (type === 'success') {
      messageEl.style.backgroundColor = '#d4edda';
      messageEl.style.color = '#155724';
      messageEl.style.border = '1px solid #c3e6cb';
    }

    messageEl.textContent = message;
    messageEl.style.display = 'block';

    // Hide message after 3 seconds
    setTimeout(() => {
      messageEl.style.display = 'none';
    }, 3000);
  }

  /**
   * Open the modal dialog
   */
  function openModal() {
    modal.style.display = 'block';
  }

  /**
   * Close the modal dialog
   */
  function closeModal() {
    modal.style.display = 'none';
    modalMessage.innerHTML = 'Are you sure you want to proceed?';
  }

  // Delete confirmation handlers
  async function confirmDelete() {
    if (!currentContractor) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/contractors/${currentContractor._id}`,
        {
          method: 'DELETE',
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete contractor');
      }

      // Close modals and refresh
      deleteConfirmationModal.style.display = 'none';
      viewContractorModal.style.display = 'none';
      await loadContractors();

      showNotification('Contractor deleted successfully', 'success');
    } catch (error) {
      console.error('Error deleting contractor:', error);
      showNotification(error.message, 'error');
    }
  }

  async function confirmDeleteEquipment() {
    if (!currentContractor || !equipmentToDelete) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/contractors/${currentContractor._id}/equipment/${equipmentToDelete}`,
        {
          method: 'DELETE',
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete equipment');
      }

      // Close modal and refresh
      deleteEquipmentConfirmationModal.style.display = 'none';
      await loadContractorDetails(currentContractor._id);

      showNotification('Equipment deleted successfully', 'success');
    } catch (error) {
      console.error('Error deleting equipment:', error);
      showNotification(error.message, 'error');
    } finally {
      equipmentToDelete = null;
    }
  }
});
