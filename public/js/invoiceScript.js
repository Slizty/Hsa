// DOM Elements
const invoicesTable = document.getElementById('invoices-body');
const invoiceModal = document.getElementById('invoice-modal');
const viewInvoiceModal = document.getElementById('view-invoice-modal');
const deleteConfirmationModal = document.getElementById(
  'delete-confirmation-modal'
);
const deleteItemConfirmationModal = document.getElementById(
  'delete-item-confirmation-modal'
);
const invoiceForm = document.getElementById('invoice-form');
const contractorSelect = document.getElementById('contractor-select');
const equipmentSelect = document.getElementById('equipment-select');
const amountInput = document.getElementById('amount-input');
const itemsList = document.getElementById('items-list');
const totalAmountSpan = document.getElementById('total-amount');
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');

// Delete confirmation elements
const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
const confirmDeleteItemBtn = document.getElementById('confirm-delete-item-btn');
const cancelDeleteItemBtn = document.getElementById('cancel-delete-item-btn');

// Global Variables
let currentInvoice = null;
let contractors = [];
let allInvoices = []; // Store current page invoices
let selectedContractorEquipment = [];
let invoiceItems = [];
let currentTotalAmount = 0;
let itemToDelete = null;
let currentPage = 1;
let totalPages = 1;
let currentSearch = '';
let locations = [];

// Status translations
const statusTranslations = {
  pending: 'قيد الانتظار',
  paid: 'مدفوع',
  cancelled: 'ملغى',
};

// Equipment type translations
const equipmentTypeTranslations = {
  equipment: 'معدة',
  resource: 'توريد',
};

// Event Listeners
document.addEventListener('DOMContentLoaded', init);
document
  .getElementById('new-invoice-btn')
  .addEventListener('click', openNewInvoiceModal);
document
  .getElementById('add-item-btn')
  .addEventListener('click', addItemToInvoice);
document
  .getElementById('save-invoice-btn')
  .addEventListener('click', saveInvoice);
document.getElementById('cancel-btn').addEventListener('click', closeModal);
document
  .getElementById('close-detail-btn')
  .addEventListener('click', closeDetailModal);
document
  .getElementById('delete-invoice-btn')
  .addEventListener('click', deleteInvoice);
document
  .getElementById('update-status-btn')
  .addEventListener('click', updateInvoiceStatus);
searchInput.addEventListener('input', searchContractorInvoices);

// Close modals on X click or outside click
document.querySelectorAll('.close').forEach((btn) => {
  btn.addEventListener('click', () => {
    invoiceModal.style.display = 'none';
    viewInvoiceModal.style.display = 'none';
    deleteConfirmationModal.style.display = 'none';
    deleteItemConfirmationModal.style.display = 'none';
  });
});

window.addEventListener('click', (e) => {
  if (e.target === invoiceModal) invoiceModal.style.display = 'none';
  if (e.target === viewInvoiceModal) viewInvoiceModal.style.display = 'none';
  if (e.target === deleteConfirmationModal)
    deleteConfirmationModal.style.display = 'none';
  if (e.target === deleteItemConfirmationModal)
    deleteItemConfirmationModal.style.display = 'none';
});

// Delete confirmation handlers
confirmDeleteBtn.addEventListener('click', confirmDelete);
cancelDeleteBtn.addEventListener('click', () => {
  deleteConfirmationModal.style.display = 'none';
});

confirmDeleteItemBtn.addEventListener('click', confirmDeleteItem);
cancelDeleteItemBtn.addEventListener('click', () => {
  deleteItemConfirmationModal.style.display = 'none';
});

// Contractor selection changes - handled by searchable dropdown below

// Initialize the application
async function init() {
  try {
    // Load contractors and invoices in parallel
    await Promise.all([loadContractors(), loadInvoices()]);
    // Seed locations only once (check localStorage flag)
    if (!localStorage.getItem('locationsSeedDone')) {
      await seedLocations();
      localStorage.setItem('locationsSeedDone', '1');
    }
    await loadLocations();
  } catch (error) {
    showNotification(
      'Failed to initialize application: ' + error.message,
      'error'
    );
  }
}

// Load all contractors
async function loadContractors() {
  try {
    const response = await fetch('/Hsa/contractors');
    if (!response.ok) throw new Error('Failed to fetch contractors');

    const data = await response.json();
    contractors = data.data;

    // Populate contractor dropdown
    populateContractorDropdown();
  } catch (error) {
    console.error('Error loading contractors:', error);
    showNotification(
      'Failed to load contractors. Please refresh the page.',
      'error'
    );
  }
}

// Populate contractor searchable dropdown
function populateContractorDropdown() {
  const dropdownList = document.getElementById('contractor-dropdown-list');
  dropdownList.innerHTML = '';

  contractors.forEach((contractor) => {
    const item = document.createElement('div');
    item.className = 'dropdown-item';
    item.textContent = contractor.name;
    item.dataset.value = contractor.name;
    item.addEventListener('click', () => selectContractor(contractor.name));
    dropdownList.appendChild(item);
  });
}

// Searchable contractor dropdown logic
const contractorSearchInput = document.getElementById('contractor-search-input');
const contractorDropdownList = document.getElementById('contractor-dropdown-list');

function selectContractor(name) {
  contractorSelect.value = name;
  contractorSearchInput.value = name;
  contractorDropdownList.classList.remove('open');
  loadContractorEquipment(name);
}

contractorSearchInput.addEventListener('focus', () => {
  contractorDropdownList.classList.add('open');
  filterContractorDropdown('');
});

contractorSearchInput.addEventListener('input', (e) => {
  contractorDropdownList.classList.add('open');
  filterContractorDropdown(e.target.value);
  // Clear selection if user is typing
  contractorSelect.value = '';
});

function filterContractorDropdown(searchTerm) {
  const items = contractorDropdownList.querySelectorAll('.dropdown-item');
  const term = searchTerm.toLowerCase().trim();
  items.forEach((item) => {
    const name = item.textContent.toLowerCase();
    item.style.display = name.includes(term) ? '' : 'none';
  });
}

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
  if (!e.target.closest('#contractor-dropdown')) {
    contractorDropdownList.classList.remove('open');
  }
});

// Load equipment for selected contractor
function loadContractorEquipment(contractorName) {
  if (!contractorName) {
    equipmentSelect.innerHTML = '<option value="">Select equipment</option>';
    selectedContractorEquipment = [];
    return;
  }

  const contractor = contractors.find((c) => c.name === contractorName);
  if (!contractor) return;

  selectedContractorEquipment = contractor.equipment || [];

  // Populate equipment dropdown
  equipmentSelect.innerHTML = '<option value="">Select equipment</option>';

  selectedContractorEquipment.forEach((equipment) => {
    const option = document.createElement('option');
    option.value = equipment.name;
    option.textContent = `${equipment.name} (${equipment.type})`;
    equipmentSelect.appendChild(option);
  });
}

// Load invoices with pagination
async function loadInvoices(page = 1) {
  try {
    // Build URL with query parameters
    let url = `/Hsa/invoices?page=${page}&limit=20`;
    if (currentSearch) {
      url += `&search=${encodeURIComponent(currentSearch)}`;
    }
    
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch invoices');

    const data = await response.json();
    allInvoices = data.data;
    currentPage = data.page;
    totalPages = data.totalPages;
    
    displayInvoices(allInvoices);
    updatePaginationControls();
  } catch (error) {
    console.error('Error loading invoices:', error);
    showNotification(
      'Failed to load invoices. Please refresh the page.',
      'error'
    );
  }
}

// Display invoices in the table
function displayInvoices(invoices) {
  invoicesTable.innerHTML = '';

  if (invoices.length === 0) {
    invoicesTable.innerHTML =
      '<tr><td colspan="6" class="text-center">No invoices found</td></tr>';
    return;
  }

  invoices.forEach((invoice) => {
    const row = document.createElement('tr');

    // Format date
    const date = new Date(invoice.date);
    const formattedDate = `${date.getDate().toString().padStart(2, '0')}/${(
      date.getMonth() + 1
    )
      .toString()
      .padStart(2, '0')}/${date.getFullYear()}`;

    // Create status pill class
    const statusClass = `status-pill status-${invoice.status}`;
    const translatedStatus =
      statusTranslations[invoice.status] || invoice.status;

    row.innerHTML = `
            <td>${escapeHtml(invoice.contractorName)}</td>
            <td>${escapeHtml(invoice.site || 'Not specified')}</td>
            <td>${formattedDate}</td>
            <td>${invoice.totalAmount.toFixed(2)}</td>
            <td><span class="${escapeHtml(statusClass)}">${escapeHtml(translatedStatus)}</span></td>
            <td>
                <button class="action-btn view-btn" data-id="${
                  invoice._id
                }">عرض</button>
            </td>
        `;

    invoicesTable.appendChild(row);

    // Add event listener to the view button
    row.querySelector('.view-btn').addEventListener('click', () => {
      openViewInvoiceModal(invoice._id);
    });
  });
}

// Open new invoice modal
function openNewInvoiceModal() {
  // Reset form
  invoiceForm.reset();
  document.getElementById('site-select').value = '';
  contractorSearchInput.value = '';
  contractorSelect.value = '';
  itemsList.innerHTML = '';
  invoiceItems = [];
  currentTotalAmount = 0;
  totalAmountSpan.textContent = '0.00';

  // Set modal title
  document.getElementById('modal-title').textContent = 'Create New Invoice';

  // Show modal
  invoiceModal.style.display = 'block';
}

// Add item to invoice
function addItemToInvoice() {
  const equipmentName = equipmentSelect.value;
  const amount = parseFloat(amountInput.value);

  if (!equipmentName) {
    showNotification('Please select equipment', 'error');
    return;
  }

  if (!amount || amount < 0) {
    showNotification('Please enter a valid amount', 'error');
    return;
  }

  const equipment = selectedContractorEquipment.find(
    (eq) => eq.name === equipmentName
  );
  if (!equipment) {
    showNotification('Equipment not found', 'error');
    return;
  }

  // Calculate unit price based on equipment type
  const unitPrice =
    equipment.type === 'equipment' ? equipment.daily : equipment.price;
  const totalPrice = unitPrice * amount;

  // Add to items array
  const newItem = {
    equipmentId: equipment._id,
    equipmentName: equipment.name,
    equipmentType: equipment.type,
    amount: amount,
    unitPrice: unitPrice,
    totalPrice: totalPrice,
  };

  invoiceItems.push(newItem);

  // Update total amount
  currentTotalAmount += totalPrice;
  totalAmountSpan.textContent = currentTotalAmount.toFixed(2);

  // Add to UI
  const itemDiv = document.createElement('div');
  itemDiv.className = 'item-row';
  itemDiv.dataset.index = invoiceItems.length - 1;

  itemDiv.innerHTML = `
        <div class="item-info">
            <div><strong>${escapeHtml(equipment.name)}</strong> (${equipment.type})</div>
            <div>Amount: ${amount} x ${unitPrice.toFixed(
    2
  )} = ${totalPrice.toFixed(2)}</div>
        </div>
        <div class="item-actions">
            <button type="button" class="remove-item">&times;</button>
        </div>
    `;

  itemsList.appendChild(itemDiv);

  // Add event listener to remove button
  itemDiv.querySelector('.remove-item').addEventListener('click', function () {
    const index = parseInt(itemDiv.dataset.index);
    removeItem(index, itemDiv);
  });

  // Reset equipment select and amount input
  equipmentSelect.selectedIndex = 0;
  amountInput.value = 1;
}

// Remove item from invoice
function removeItem(index, element) {
  const item = invoiceItems[index];

  // Update total amount
  currentTotalAmount -= item.totalPrice;
  totalAmountSpan.textContent = currentTotalAmount.toFixed(2);

  // Remove from array
  invoiceItems.splice(index, 1);

  // Remove from UI
  element.remove();

  // Update indices for remaining items
  const remainingItems = itemsList.querySelectorAll('.item-row');
  remainingItems.forEach((item, i) => {
    item.dataset.index = i;
  });
}

// Save invoice
async function saveInvoice(e) {
  e.preventDefault();

  const contractorName = contractorSelect.value;
  const site = document.getElementById('site-select').value;

  if (!contractorName) {
    showNotification('Please select a contractor', 'error');
    return;
  }

  if (!site) {
    showNotification('الرجاء اختيار الموقع', 'error');
    return;
  }

  if (invoiceItems.length === 0) {
    showNotification('Please add at least one item', 'error');
    return;
  }

  try {
    const response = await fetch('/Hsa/invoices', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contractorName,
        site,
        items: invoiceItems,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to save invoice');
    }

    // Close modal and refresh invoices
    closeModal();
    await loadInvoices();

    // Show success message
    showNotification('Invoice created successfully', 'success');
  } catch (error) {
    console.error('Error saving invoice:', error);
    showNotification(error.message, 'error');
  }
}

// Open view invoice modal
async function openViewInvoiceModal(invoiceId) {
  try {
    const response = await fetch(`/Hsa/invoices/${invoiceId}`);
    if (!response.ok) throw new Error('Failed to fetch invoice details');

    const data = await response.json();
    const invoice = data.data;
    currentInvoice = invoice;

    // Update modal content
    document.getElementById('detail-id').textContent = invoice._id;
    document.getElementById('detail-invoice-number').textContent =
      invoice.invoiceNumber || 'N/A';
    document.getElementById('detail-contractor').textContent =
      invoice.contractorName;
    document.getElementById('detail-site').textContent =
      invoice.site || 'Not specified';
    document.getElementById('detail-date').textContent = formatDate(
      invoice.date
    );
    document.getElementById('detail-status').textContent =
      statusTranslations[invoice.status] || invoice.status;
    document.getElementById('detail-total').textContent = formatCurrency(
      invoice.totalAmount
    );

    // Populate items table
    const itemsBody = document.getElementById('detail-items-body');
    itemsBody.innerHTML = '';

    invoice.items.forEach((item) => {
      const row = document.createElement('tr');
      const translatedType =
        equipmentTypeTranslations[item.equipmentType] || item.equipmentType;

      row.innerHTML = `
                <td>${escapeHtml(item.equipmentName)}</td>
                <td>${escapeHtml(translatedType)}</td>
                <td class="amount-cell">
                    <span class="amount-display">${item.amount}</span>
                    <input type="number" class="amount-input" value="${item.amount}" min="0.01" step="any" style="display: none;">
                </td>
                <td>${item.unitPrice.toFixed(2)}</td>
                <td class="total-price">${item.totalPrice.toFixed(2)}</td>
                <td>
                    <button class="action-btn edit-item-btn" data-id="${
                      item._id
                    }">تعديل</button>
                    <button class="action-btn save-item-btn" data-id="${
                      item._id
                    }" style="display: none;">حفظ</button>
                    <button class="action-btn cancel-edit-btn" data-id="${
                      item._id
                    }" style="display: none;">إلغاء</button>
                    <button class="action-btn remove-item-btn" data-id="${
                      item._id
                    }">إزالة</button>
                </td>
            `;

      itemsBody.appendChild(row);

      // Add event listeners to buttons
      row.querySelector('.remove-item-btn').addEventListener('click', () => {
        removeInvoiceItem(invoice._id, item._id);
      });
      
      row.querySelector('.edit-item-btn').addEventListener('click', () => {
        toggleEditMode(row, item._id, true);
      });
      
      row.querySelector('.save-item-btn').addEventListener('click', () => {
        saveItemEdit(invoice._id, item._id, row);
      });
      
      row.querySelector('.cancel-edit-btn').addEventListener('click', () => {
        toggleEditMode(row, item._id, false);
        row.querySelector('.amount-input').value = item.amount; // Reset to original value
      });
    });

    // Load equipment dropdown for adding new items
    loadDetailEquipmentDropdown(invoice.contractorName);

    // Reset the add-item form
    document.getElementById('detail-amount-input').value = 1;

    // Show modal
    viewInvoiceModal.style.display = 'block';
  } catch (error) {
    console.error('Error opening invoice details:', error);
    showNotification(
      'Failed to load invoice details: ' + error.message,
      'error'
    );
  }
}

// Close modal
function closeModal() {
  invoiceModal.style.display = 'none';
  currentInvoice = null;
}

// Close detail modal
function closeDetailModal() {
  viewInvoiceModal.style.display = 'none';
  currentInvoice = null;
}

// Update invoice status
async function updateInvoiceStatus() {
  if (!currentInvoice) return;

  const newStatus = document.getElementById('status-select').value;

  try {
    const response = await fetch(`/Hsa/invoices/${currentInvoice._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: newStatus }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to update status');
    }

    // Refresh invoice details and list
    closeDetailModal();
    await loadInvoices();

    // Show success message
    showNotification('Invoice status updated successfully', 'success');
  } catch (error) {
    console.error('Error updating invoice status:', error);
    showNotification(error.message, 'error');
  }
}

// Delete invoice
function deleteInvoice() {
  if (!currentInvoice) return;
  deleteConfirmationModal.style.display = 'block';
}

async function confirmDelete() {
  try {
    const subtractDues = document.getElementById('subtract-dues').checked;

    // First, get the invoice details to know the amount and contractor
    const response = await fetch(`/Hsa/invoices/${currentInvoice._id}`);
    if (!response.ok) throw new Error('Failed to fetch invoice details');

    const data = await response.json();
    const invoice = data.data;

    // Delete the invoice
    const deleteResponse = await fetch(`/Hsa/invoices/${currentInvoice._id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        subtractDues,
        contractorName: invoice.contractorName,
        amount: invoice.totalAmount,
      }),
    });

    if (!deleteResponse.ok) {
      throw new Error('Failed to delete invoice');
    }

    // Close modals and refresh
    deleteConfirmationModal.style.display = 'none';
    viewInvoiceModal.style.display = 'none';

    // Show success message
    showNotification('Invoice deleted successfully', 'success');

    // Refresh the invoices list
    await loadInvoices();
  } catch (error) {
    console.error('Error deleting invoice:', error);
    showNotification('Failed to delete invoice: ' + error.message, 'error');
  }
}

// Remove an item from an existing invoice
function removeInvoiceItem(invoiceId, itemId) {
  itemToDelete = { invoiceId, itemId };
  // Update the delete item confirmation modal to include the checkbox
  const modalContent = document.querySelector(
    '#delete-item-confirmation-modal .modal-content'
  );

  // Add checkbox for subtracting dues if not already present
  if (!document.getElementById('subtract-item-dues')) {
    const checkboxDiv = document.createElement('div');
    checkboxDiv.className = 'checkbox-container';
    checkboxDiv.innerHTML = `
      <input type="checkbox" id="subtract-item-dues" checked>
      <label for="subtract-item-dues">Subtract amount from contractor dues</label>
    `;

    // Find the buttons container or create one if it doesn't exist
    let buttonsContainer = modalContent.querySelector('.buttons-container');
    if (!buttonsContainer) {
      buttonsContainer = document.createElement('div');
      buttonsContainer.className = 'buttons-container';
      modalContent.appendChild(buttonsContainer);

      // Move the existing buttons to the container
      const confirmBtn = document.getElementById('confirm-delete-item-btn');
      const cancelBtn = document.getElementById('cancel-delete-item-btn');
      if (confirmBtn) buttonsContainer.appendChild(confirmBtn);
      if (cancelBtn) buttonsContainer.appendChild(cancelBtn);
    }

    // Insert the checkbox before the buttons container
    modalContent.insertBefore(checkboxDiv, buttonsContainer);
  }

  deleteItemConfirmationModal.style.display = 'block';
}

async function confirmDeleteItem() {
  if (!itemToDelete) return;

  try {
    const subtractDues = document.getElementById('subtract-item-dues').checked;

    // First, get the invoice details to know the item amount and contractor
    const response = await fetch(`/Hsa/invoices/${itemToDelete.invoiceId}`);
    if (!response.ok) throw new Error('Failed to fetch invoice details');

    const data = await response.json();
    const invoice = data.data;
    const item = invoice.items.find((item) => item._id === itemToDelete.itemId);

    if (!item) throw new Error('Item not found in invoice');

    // Delete the item
    const deleteResponse = await fetch(
      `/Hsa/invoices/${itemToDelete.invoiceId}/items/${itemToDelete.itemId}`,
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subtractDues,
          contractorName: invoice.contractorName,
          amount: item.totalPrice,
        }),
      }
    );

    if (!deleteResponse.ok) {
      const errorData = await deleteResponse.json();
      throw new Error(errorData.message || 'Failed to remove item');
    }

    // Close modal and refresh
    deleteItemConfirmationModal.style.display = 'none';
    closeDetailModal();
    await loadInvoices();

    // Show success message
    showNotification('Item removed successfully', 'success');
  } catch (error) {
    console.error('Error removing invoice item:', error);
    showNotification(error.message, 'error');
  } finally {
    itemToDelete = null;
  }
}

// Search for invoices by contractor name
function searchContractorInvoices() {
  const searchTerm = searchInput.value.trim();
  currentSearch = searchTerm;
  currentPage = 1; // Reset to first page on new search
  loadInvoices(1);
}

// Show notification
function showNotification(message, type) {
  // Create or get notification container
  let notificationContainer = document.querySelector('.notification-container');
  if (!notificationContainer) {
    notificationContainer = document.createElement('div');
    notificationContainer.className = 'notification-container';
    document.body.appendChild(notificationContainer);
  }

  // Create notification
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;

  // Create notification content
  const notificationContent = document.createElement('div');
  notificationContent.className = 'notification-content';

  // Add icon based on type
  const icon = document.createElement('span');
  icon.className = 'notification-icon';
  icon.innerHTML = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';

  // Add message
  const message_span = document.createElement('span');
  message_span.className = 'notification-message';
  message_span.textContent = message;

  // Assemble notification
  notificationContent.appendChild(icon);
  notificationContent.appendChild(message_span);
  notification.appendChild(notificationContent);

  // Add close button
  const closeBtn = document.createElement('button');
  closeBtn.className = 'notification-close';
  closeBtn.innerHTML = '&times;';
  closeBtn.onclick = () => {
    notification.classList.add('hiding');
    setTimeout(() => notification.remove(), 300);
  };
  notification.appendChild(closeBtn);

  // Add to container
  notificationContainer.appendChild(notification);

  // Remove after timeout
  setTimeout(() => {
    notification.classList.add('hiding');
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// Helper function to format currency
function formatCurrency(amount) {
  return parseFloat(amount).toFixed(2);
}

// Helper function to format date
function formatDate(dateString) {
  const date = new Date(dateString);
  return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1)
    .toString()
    .padStart(2, '0')}/${date.getFullYear()}`;
}

// Toggle edit mode for invoice items
function toggleEditMode(row, itemId, isEditing) {
  const amountDisplay = row.querySelector('.amount-display');
  const amountInput = row.querySelector('.amount-input');
  const editBtn = row.querySelector('.edit-item-btn');
  const saveBtn = row.querySelector('.save-item-btn');
  const cancelBtn = row.querySelector('.cancel-edit-btn');
  const removeBtn = row.querySelector('.remove-item-btn');

  if (isEditing) {
    // Switch to edit mode
    amountDisplay.style.display = 'none';
    amountInput.style.display = 'inline-block';
    editBtn.style.display = 'none';
    saveBtn.style.display = 'inline-block';
    cancelBtn.style.display = 'inline-block';
    removeBtn.style.display = 'none';
    amountInput.focus();
  } else {
    // Switch to view mode
    amountDisplay.style.display = 'inline-block';
    amountInput.style.display = 'none';
    editBtn.style.display = 'inline-block';
    saveBtn.style.display = 'none';
    cancelBtn.style.display = 'none';
    removeBtn.style.display = 'inline-block';
  }
}

// Save item edit
async function saveItemEdit(invoiceId, itemId, row) {
  const amountInput = row.querySelector('.amount-input');
  const newAmount = parseFloat(amountInput.value);

  if (!newAmount || newAmount <= 0) {
    showNotification('Please enter a valid amount', 'error');
    return;
  }

  try {
    const response = await fetch(`/Hsa/invoices/${invoiceId}/items/${itemId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: newAmount }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to update item');
    }

    const data = await response.json();
    const updatedInvoice = data.data;
    
    // Find the updated item
    const updatedItem = updatedInvoice.items.find(item => item._id === itemId);
    
    if (updatedItem) {
      // Update the display
      const amountDisplay = row.querySelector('.amount-display');
      const totalPriceCell = row.querySelector('.total-price');
      
      amountDisplay.textContent = updatedItem.amount;
      totalPriceCell.textContent = updatedItem.totalPrice.toFixed(2);
      
      // Update the total amount in the modal
      document.getElementById('detail-total').textContent = formatCurrency(updatedInvoice.totalAmount);
      
      // Update the current invoice object
      currentInvoice = updatedInvoice;
    }

    // Switch back to view mode
    toggleEditMode(row, itemId, false);
    
    showNotification('Item updated successfully', 'success');
    
    // Reload the invoices list to reflect changes
    await loadInvoices();
    
  } catch (error) {
    console.error('Error updating item:', error);
    showNotification('Failed to update item: ' + error.message, 'error');
  }
}

// Load equipment dropdown in the detail modal for adding items
function loadDetailEquipmentDropdown(contractorName) {
  const detailEquipmentSelect = document.getElementById('detail-equipment-select');
  detailEquipmentSelect.innerHTML = '<option value="">اختر معدة</option>';

  const contractor = contractors.find((c) => c.name === contractorName);
  if (!contractor) return;

  const equipment = contractor.equipment || [];
  equipment.forEach((eq) => {
    const option = document.createElement('option');
    option.value = eq.name;
    option.textContent = `${eq.name} (${eq.type === 'equipment' ? 'معدة' : 'توريد'})`;
    detailEquipmentSelect.appendChild(option);
  });
}

// Add item to an existing invoice
async function addItemToExistingInvoice() {
  if (!currentInvoice) return;

  const equipmentName = document.getElementById('detail-equipment-select').value;
  const amount = parseFloat(document.getElementById('detail-amount-input').value);

  if (!equipmentName) {
    showNotification('الرجاء اختيار معدة', 'error');
    return;
  }

  if (!amount || amount <= 0) {
    showNotification('الرجاء إدخال كمية صحيحة', 'error');
    return;
  }

  try {
    const response = await fetch(`/Hsa/invoices/${currentInvoice._id}/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ equipmentName, amount }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'فشل في إضافة البند');
    }

    showNotification('تم إضافة البند بنجاح', 'success');

    // Reload the invoice details to show the new item
    await openViewInvoiceModal(currentInvoice._id);

    // Reload the invoices list to reflect updated total
    await loadInvoices(currentPage);
  } catch (error) {
    console.error('Error adding item:', error);
    showNotification('فشل في إضافة البند: ' + error.message, 'error');
  }
}

// Event listener for add item to existing invoice button
document.getElementById('add-item-to-invoice-btn').addEventListener('click', addItemToExistingInvoice);

// ==========================================
// Equipment Edit/Add from Invoice Screen
// ==========================================

const editEquipmentModal = document.getElementById('edit-equipment-modal');
const addEquipmentModal = document.getElementById('add-equipment-modal');

// Close equipment modals on X click
editEquipmentModal.querySelector('.close').addEventListener('click', () => {
  editEquipmentModal.style.display = 'none';
});
addEquipmentModal.querySelector('.close').addEventListener('click', () => {
  addEquipmentModal.style.display = 'none';
});

// Close on outside click
window.addEventListener('click', (e) => {
  if (e.target === editEquipmentModal) editEquipmentModal.style.display = 'none';
  if (e.target === addEquipmentModal) addEquipmentModal.style.display = 'none';
});

// Cancel buttons
document.getElementById('cancel-edit-eq-btn').addEventListener('click', () => {
  editEquipmentModal.style.display = 'none';
});
document.getElementById('cancel-add-eq-btn').addEventListener('click', () => {
  addEquipmentModal.style.display = 'none';
});

// Update label when type changes in add-equipment modal
document.getElementById('new-eq-type').addEventListener('change', function() {
  document.getElementById('new-eq-rate-label').textContent =
    this.value === 'equipment' ? 'اليومية:' : 'السعر:';
});

// --- Helper: find contractor object and equipment index by name ---
function findContractorAndEquipmentIndex(contractorName, equipmentName) {
  const contractor = contractors.find(c => c.name === contractorName);
  if (!contractor) return null;
  const eqIndex = contractor.equipment.findIndex(eq => eq.name === equipmentName);
  if (eqIndex === -1) return null;
  const equipment = contractor.equipment[eqIndex];
  return { contractor, eqIndex, equipment };
}

// --- EDIT EQUIPMENT ---

// New invoice: edit equipment button
document.getElementById('edit-equipment-btn').addEventListener('click', () => {
  const contractorName = contractorSelect.value;
  const equipmentName = equipmentSelect.value;
  if (!contractorName) { showNotification('الرجاء اختيار مقاول أولاً', 'error'); return; }
  if (!equipmentName) { showNotification('الرجاء اختيار معدة أولاً', 'error'); return; }
  const result = findContractorAndEquipmentIndex(contractorName, equipmentName);
  if (!result) { showNotification('المعدة غير موجودة', 'error'); return; }
  openEditEquipmentModal(result.contractor._id, result.eqIndex, result.equipment, 'new-invoice');
});

// Existing invoice: edit equipment button
document.getElementById('detail-edit-equipment-btn').addEventListener('click', () => {
  if (!currentInvoice) return;
  const contractorName = currentInvoice.contractorName;
  const equipmentName = document.getElementById('detail-equipment-select').value;
  if (!equipmentName) { showNotification('الرجاء اختيار معدة أولاً', 'error'); return; }
  const result = findContractorAndEquipmentIndex(contractorName, equipmentName);
  if (!result) { showNotification('المعدة غير موجودة', 'error'); return; }
  openEditEquipmentModal(result.contractor._id, result.eqIndex, result.equipment, 'existing-invoice');
});

function openEditEquipmentModal(contractorId, eqIndex, equipment, context) {
  document.getElementById('edit-eq-name').value = equipment.name;
  const rate = equipment.type === 'equipment' ? equipment.daily : equipment.price;
  document.getElementById('edit-eq-rate').value = rate || 0;
  document.getElementById('edit-eq-rate-label').textContent =
    equipment.type === 'equipment' ? 'اليومية:' : 'السعر:';
  document.getElementById('edit-eq-contractor-id').value = contractorId;
  document.getElementById('edit-eq-index').value = eqIndex;
  document.getElementById('edit-eq-type').value = equipment.type;
  document.getElementById('edit-eq-context').value = context;
  editEquipmentModal.style.display = 'block';
}

document.getElementById('edit-equipment-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const contractorId = document.getElementById('edit-eq-contractor-id').value;
  const eqIndex = document.getElementById('edit-eq-index').value;
  const eqType = document.getElementById('edit-eq-type').value;
  const context = document.getElementById('edit-eq-context').value;
  const name = document.getElementById('edit-eq-name').value.trim();
  const rateValue = parseFloat(document.getElementById('edit-eq-rate').value);

  if (!name) { showNotification('الرجاء إدخال اسم المعدة', 'error'); return; }
  if (!rateValue && rateValue !== 0) { showNotification('الرجاء إدخال السعر', 'error'); return; }

  const updateData = { name, type: eqType };
  if (eqType === 'equipment') {
    updateData.daily = rateValue;
  } else {
    updateData.price = rateValue;
  }

  try {
    const response = await fetch(`/Hsa/contractors/${contractorId}/equipment/${eqIndex}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updateData),
    });
    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.message || 'فشل في تعديل المعدة');
    }

    editEquipmentModal.style.display = 'none';
    showNotification('تم تعديل المعدة بنجاح', 'success');

    // Refresh contractors list and re-populate equipment dropdown
    await loadContractors();
    if (context === 'new-invoice') {
      loadContractorEquipment(contractorSelect.value);
    } else if (context === 'existing-invoice' && currentInvoice) {
      loadDetailEquipmentDropdown(currentInvoice.contractorName);
    }
  } catch (error) {
    console.error('Error updating equipment:', error);
    showNotification('فشل في تعديل المعدة: ' + error.message, 'error');
  }
});

// --- ADD NEW EQUIPMENT ---

// New invoice: add equipment button
document.getElementById('add-equipment-btn').addEventListener('click', () => {
  const contractorName = contractorSelect.value;
  if (!contractorName) { showNotification('الرجاء اختيار مقاول أولاً', 'error'); return; }
  const contractor = contractors.find(c => c.name === contractorName);
  if (!contractor) { showNotification('المقاول غير موجود', 'error'); return; }
  openAddEquipmentModal(contractor._id, 'new-invoice');
});

// Existing invoice: add equipment button
document.getElementById('detail-add-equipment-btn').addEventListener('click', () => {
  if (!currentInvoice) return;
  const contractor = contractors.find(c => c.name === currentInvoice.contractorName);
  if (!contractor) { showNotification('المقاول غير موجود', 'error'); return; }
  openAddEquipmentModal(contractor._id, 'existing-invoice');
});

function openAddEquipmentModal(contractorId, context) {
  document.getElementById('add-equipment-form').reset();
  document.getElementById('new-eq-rate-label').textContent = 'اليومية:';
  document.getElementById('new-eq-contractor-id').value = contractorId;
  document.getElementById('new-eq-context').value = context;
  addEquipmentModal.style.display = 'block';
}

document.getElementById('add-equipment-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const contractorId = document.getElementById('new-eq-contractor-id').value;
  const context = document.getElementById('new-eq-context').value;
  const name = document.getElementById('new-eq-name').value.trim();
  const type = document.getElementById('new-eq-type').value;
  const rateValue = parseFloat(document.getElementById('new-eq-rate').value);

  if (!name) { showNotification('الرجاء إدخال اسم المعدة', 'error'); return; }

  const newEquipment = { name, type };
  if (type === 'equipment') {
    newEquipment.daily = rateValue || 0;
  } else {
    newEquipment.price = rateValue || 0;
  }

  try {
    const response = await fetch(`/Hsa/contractors/${contractorId}/equipment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newEquipment),
    });
    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.message || 'فشل في إضافة المعدة');
    }

    addEquipmentModal.style.display = 'none';
    showNotification('تم إضافة المعدة بنجاح', 'success');

    // Refresh contractors list and re-populate equipment dropdown
    await loadContractors();
    if (context === 'new-invoice') {
      loadContractorEquipment(contractorSelect.value);
    } else if (context === 'existing-invoice' && currentInvoice) {
      loadDetailEquipmentDropdown(currentInvoice.contractorName);
    }
  } catch (error) {
    console.error('Error adding equipment:', error);
    showNotification('فشل في إضافة المعدة: ' + error.message, 'error');
  }
});

// ==========================================
// Locations Management
// ==========================================

// Seed locations from existing invoices (runs once on init)
async function seedLocations() {
  try {
    await fetch('/Hsa/locations/seed', { method: 'POST' });
  } catch (error) {
    console.error('Error seeding locations:', error);
  }
}

// Load all locations from API
async function loadLocations() {
  try {
    const response = await fetch('/Hsa/locations');
    if (!response.ok) throw new Error('Failed to fetch locations');
    const data = await response.json();
    locations = data.data;
    populateSiteDropdown();
    renderLocationsPanel();
  } catch (error) {
    console.error('Error loading locations:', error);
  }
}

// Populate site dropdown in invoice modal
function populateSiteDropdown() {
  const siteSelect = document.getElementById('site-select');
  const currentValue = siteSelect.value;
  siteSelect.innerHTML = '<option value="">اختر الموقع</option>';
  locations.forEach((loc) => {
    const option = document.createElement('option');
    option.value = loc.name;
    option.textContent = loc.name;
    siteSelect.appendChild(option);
  });
  // Restore selection if it still exists
  if (currentValue) siteSelect.value = currentValue;
}

// Render locations panel list
function renderLocationsPanel() {
  const locationsList = document.getElementById('locations-list');
  locationsList.innerHTML = '';

  if (locations.length === 0) {
    locationsList.innerHTML = '<p class="no-data">لا توجد مواقع</p>';
    return;
  }

  locations.forEach((loc) => {
    const item = document.createElement('div');
    item.className = 'location-item';
    item.dataset.id = loc._id;

    item.innerHTML = `
      <span class="location-name">${escapeHtml(loc.name)}</span>
      <div class="location-actions">
        <button class="icon-btn edit-location-btn" title="تعديل">✏️</button>
        <button class="icon-btn delete-location-btn" title="حذف">🗑️</button>
      </div>
    `;

    // Edit button
    item.querySelector('.edit-location-btn').addEventListener('click', () => {
      startEditLocation(item, loc);
    });

    // Delete button
    item.querySelector('.delete-location-btn').addEventListener('click', async () => {
      if (!confirm(`هل أنت متأكد من حذف الموقع "${loc.name}"؟`)) return;
      try {
        const response = await fetch(`/Hsa/locations/${loc._id}`, { method: 'DELETE' });
        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.message || 'فشل في حذف الموقع');
        }
        showNotification('تم حذف الموقع بنجاح', 'success');
        await loadLocations();
      } catch (error) {
        showNotification(error.message, 'error');
      }
    });

    locationsList.appendChild(item);
  });
}

// Inline edit for a location
function startEditLocation(itemEl, loc) {
  const nameSpan = itemEl.querySelector('.location-name');
  const actionsDiv = itemEl.querySelector('.location-actions');
  const originalName = loc.name;

  // Replace name with input
  nameSpan.innerHTML = `<input type="text" class="edit-location-input" value="${escapeHtml(originalName)}" />`;
  const input = nameSpan.querySelector('input');
  input.focus();
  input.select();

  // Replace actions with save/cancel
  actionsDiv.innerHTML = `
    <button class="icon-btn save-edit-btn" title="حفظ">✅</button>
    <button class="icon-btn cancel-edit-btn" title="إلغاء">❌</button>
  `;

  const saveEdit = async () => {
    const newName = input.value.trim();
    if (!newName) { showNotification('الرجاء إدخال اسم الموقع', 'error'); return; }
    if (newName === originalName) { await loadLocations(); return; }

    try {
      const response = await fetch(`/Hsa/locations/${loc._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName }),
      });
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.message || 'فشل في تعديل الموقع');
      }
      showNotification('تم تعديل الموقع بنجاح', 'success');
      await loadLocations();
    } catch (error) {
      showNotification(error.message, 'error');
    }
  };

  actionsDiv.querySelector('.save-edit-btn').addEventListener('click', saveEdit);
  actionsDiv.querySelector('.cancel-edit-btn').addEventListener('click', () => loadLocations());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveEdit();
    if (e.key === 'Escape') loadLocations();
  });
}

// Add location from locations panel
document.getElementById('add-location-btn').addEventListener('click', async () => {
  const input = document.getElementById('new-location-input');
  const name = input.value.trim();
  if (!name) { showNotification('الرجاء إدخال اسم الموقع', 'error'); return; }

  try {
    const response = await fetch('/Hsa/locations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.message || 'فشل في إضافة الموقع');
    }
    input.value = '';
    showNotification('تم إضافة الموقع بنجاح', 'success');
    await loadLocations();
  } catch (error) {
    showNotification(error.message, 'error');
  }
});

// Allow Enter key in the add-location input
document.getElementById('new-location-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    document.getElementById('add-location-btn').click();
  }
});

// Sidebar: Locations panel toggle
document.getElementById('locations-btn').addEventListener('click', () => {
  // Hide all panels, show locations panel
  document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
  document.getElementById('locations-panel').classList.add('active');
  // Update sidebar active state
  document.querySelectorAll('.sidebar-btn').forEach((b) => b.classList.remove('active'));
  document.getElementById('locations-btn').classList.add('active');
});

// Sidebar: View all invoices (re-show invoices panel)
document.getElementById('view-all-btn').addEventListener('click', () => {
  document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
  document.getElementById('invoices-list').classList.add('active');
  document.querySelectorAll('.sidebar-btn').forEach((b) => b.classList.remove('active'));
  document.getElementById('view-all-btn').classList.add('active');
});

// Quick-add site from invoice creation modal (+ button next to dropdown)
document.getElementById('add-site-btn').addEventListener('click', async () => {
  const name = prompt('اسم الموقع الجديد:');
  if (!name || !name.trim()) return;

  try {
    const response = await fetch('/Hsa/locations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.message || 'فشل في إضافة الموقع');
    }
    showNotification('تم إضافة الموقع بنجاح', 'success');
    await loadLocations();
    // Auto-select the newly added location
    document.getElementById('site-select').value = name.trim();
  } catch (error) {
    showNotification(error.message, 'error');
  }
});

// Update pagination controls
function updatePaginationControls() {
  // Find or create pagination container
  let paginationContainer = document.querySelector('.pagination-container');
  
  if (!paginationContainer) {
    // Create pagination container
    paginationContainer = document.createElement('div');
    paginationContainer.className = 'pagination-container';
    
    // Insert after the table
    const tableContainer = document.querySelector('.table-container');
    tableContainer.parentNode.insertBefore(paginationContainer, tableContainer.nextSibling);
  }
  
  // Clear existing pagination
  paginationContainer.innerHTML = '';
  
  if (totalPages <= 1) {
    // Hide pagination if only one page
    paginationContainer.style.display = 'none';
    return;
  }
  
  paginationContainer.style.display = 'flex';
  
  // First page button
  const firstBtn = document.createElement('button');
  firstBtn.className = 'pagination-btn';
  firstBtn.textContent = '« الأولى';
  firstBtn.disabled = currentPage === 1;
  firstBtn.addEventListener('click', () => {
    loadInvoices(1);
  });
  paginationContainer.appendChild(firstBtn);
  
  // Previous button
  const prevBtn = document.createElement('button');
  prevBtn.className = 'pagination-btn';
  prevBtn.textContent = '‹ السابق';
  prevBtn.disabled = currentPage === 1;
  prevBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      loadInvoices(currentPage - 1);
    }
  });
  paginationContainer.appendChild(prevBtn);
  
  // Page input container
  const pageInputContainer = document.createElement('div');
  pageInputContainer.className = 'page-input-container';
  
  const pageLabel = document.createElement('span');
  pageLabel.textContent = 'صفحة';
  pageLabel.className = 'page-label';
  
  const pageInput = document.createElement('input');
  pageInput.type = 'number';
  pageInput.className = 'page-input';
  pageInput.min = 1;
  pageInput.max = totalPages;
  pageInput.value = currentPage;
  pageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      const pageNum = parseInt(pageInput.value);
      if (pageNum >= 1 && pageNum <= totalPages) {
        loadInvoices(pageNum);
      } else {
        pageInput.value = currentPage;
        showNotification(`الرجاء إدخال رقم صفحة بين 1 و ${totalPages}`, 'error');
      }
    }
  });
  pageInput.addEventListener('blur', () => {
    pageInput.value = currentPage; // Reset to current page if user leaves without pressing Enter
  });
  
  const pageTotal = document.createElement('span');
  pageTotal.textContent = `من ${totalPages}`;
  pageTotal.className = 'page-label';
  
  pageInputContainer.appendChild(pageLabel);
  pageInputContainer.appendChild(pageInput);
  pageInputContainer.appendChild(pageTotal);
  paginationContainer.appendChild(pageInputContainer);
  
  // Next button
  const nextBtn = document.createElement('button');
  nextBtn.className = 'pagination-btn';
  nextBtn.textContent = 'التالي ›';
  nextBtn.disabled = currentPage === totalPages;
  nextBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
      loadInvoices(currentPage + 1);
    }
  });
  paginationContainer.appendChild(nextBtn);
  
  // Last page button
  const lastBtn = document.createElement('button');
  lastBtn.className = 'pagination-btn';
  lastBtn.textContent = 'الأخيرة »';
  lastBtn.disabled = currentPage === totalPages;
  lastBtn.addEventListener('click', () => {
    loadInvoices(totalPages);
  });
  paginationContainer.appendChild(lastBtn);
}

