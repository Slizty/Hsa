// DOM Elements
const invoicesTable = document.getElementById('invoices-body');
const invoiceModal = document.getElementById('invoice-modal');
const viewInvoiceModal = document.getElementById('view-invoice-modal');
const invoiceForm = document.getElementById('invoice-form');
const contractorSelect = document.getElementById('contractor-select');
const equipmentSelect = document.getElementById('equipment-select');
const amountInput = document.getElementById('amount-input');
const itemsList = document.getElementById('items-list');
const totalAmountSpan = document.getElementById('total-amount');
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');

// Global Variables
let currentInvoice = null;
let contractors = [];
let selectedContractorEquipment = [];
let invoiceItems = [];
let currentTotalAmount = 0;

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
searchBtn.addEventListener('click', searchContractorInvoices);

// Close modals when clicking on the X or outside the modal
document.querySelectorAll('.close').forEach((closeBtn) => {
  closeBtn.addEventListener('click', function () {
    this.closest('.modal').style.display = 'none';
  });
});

window.addEventListener('click', function (event) {
  if (event.target === invoiceModal) {
    invoiceModal.style.display = 'none';
  }
  if (event.target === viewInvoiceModal) {
    viewInvoiceModal.style.display = 'none';
  }
});

// Contractor selection changes
contractorSelect.addEventListener('change', function () {
  const selectedContractor = this.value;
  loadContractorEquipment(selectedContractor);
});

// Initialize the application
async function init() {
  try {
    await loadContractors();
    await loadInvoices();
  } catch (error) {
    showError('Failed to initialize application: ' + error.message);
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
    showError('Failed to load contractors. Please refresh the page.');
  }
}

// Populate contractor dropdown
function populateContractorDropdown() {
  contractorSelect.innerHTML = '<option value="">Select a contractor</option>';

  contractors.forEach((contractor) => {
    const option = document.createElement('option');
    option.value = contractor.name;
    option.textContent = contractor.name;
    contractorSelect.appendChild(option);
  });
}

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

// Load all invoices
async function loadInvoices() {
  try {
    const response = await fetch('/Hsa/invoices');
    if (!response.ok) throw new Error('Failed to fetch invoices');

    const data = await response.json();
    displayInvoices(data.data);
  } catch (error) {
    console.error('Error loading invoices:', error);
    showError('Failed to load invoices. Please refresh the page.');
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

    row.innerHTML = `
            <td>${invoice._id}</td>
            <td>${invoice.contractorName}</td>
            <td>${formattedDate}</td>
            <td>${invoice.totalAmount.toFixed(2)}</td>
            <td><span class="${statusClass}">${invoice.status}</span></td>
            <td>
                <button class="action-btn view-btn" data-id="${
                  invoice._id
                }">View</button>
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
    showError('Please select equipment');
    return;
  }

  if (!amount || amount <= 0) {
    showError('Please enter a valid amount');
    return;
  }

  const equipment = selectedContractorEquipment.find(
    (eq) => eq.name === equipmentName
  );
  if (!equipment) {
    showError('Equipment not found');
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
            <div><strong>${equipment.name}</strong> (${equipment.type})</div>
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

  if (!contractorName) {
    showError('Please select a contractor');
    return;
  }

  if (invoiceItems.length === 0) {
    showError('Please add at least one item to the invoice');
    return;
  }

  try {
    const invoiceData = {
      contractorName: contractorName,
      items: invoiceItems.map((item) => ({
        equipmentName: item.equipmentName,
        amount: item.amount,
      })),
    };

    const url = currentInvoice
      ? `/Hsa/invoices/${currentInvoice._id}`
      : '/Hsa/invoices';
    const method = currentInvoice ? 'PATCH' : 'POST';

    const response = await fetch(url, {
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invoiceData),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to save invoice');
    }

    // Close modal and refresh invoices
    closeModal();
    await loadInvoices();

    // Show success message
    alert(
      currentInvoice
        ? 'Invoice updated successfully'
        : 'Invoice created successfully'
    );
  } catch (error) {
    console.error('Error saving invoice:', error);
    showError(error.message);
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

    // Populate invoice details
    document.getElementById('detail-id').textContent = invoice._id;
    document.getElementById('detail-contractor').textContent =
      invoice.contractorName;

    // Format date
    const date = new Date(invoice.date);
    const formattedDate = `${date.getDate().toString().padStart(2, '0')}/${(
      date.getMonth() + 1
    )
      .toString()
      .padStart(2, '0')}/${date.getFullYear()}`;
    document.getElementById('detail-date').textContent = formattedDate;

    // Status with styling
    const statusSpan = document.getElementById('detail-status');
    statusSpan.textContent = invoice.status;
    statusSpan.className = `status-pill status-${invoice.status}`;

    // Total amount
    document.getElementById('detail-total').textContent =
      invoice.totalAmount.toFixed(2);

    // Set status dropdown value
    document.getElementById('status-select').value = invoice.status;

    // Populate items table
    const itemsBody = document.getElementById('detail-items-body');
    itemsBody.innerHTML = '';

    invoice.items.forEach((item) => {
      const row = document.createElement('tr');
      row.innerHTML = `
                <td>${item.equipmentName}</td>
                <td>${item.equipmentType}</td>
                <td>${item.amount}</td>
                <td>${item.unitPrice.toFixed(2)}</td>
                <td>${item.totalPrice.toFixed(2)}</td>
                <td>
                    <button class="action-btn remove-item-btn" data-id="${
                      item._id
                    }">Remove</button>
                </td>
            `;

      itemsBody.appendChild(row);

      // Add event listener to remove button
      row.querySelector('.remove-item-btn').addEventListener('click', () => {
        removeInvoiceItem(invoice._id, item._id);
      });
    });

    // Show modal
    viewInvoiceModal.style.display = 'block';
  } catch (error) {
    console.error('Error opening invoice details:', error);
    showError('Failed to load invoice details: ' + error.message);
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
    alert('Invoice status updated successfully');
  } catch (error) {
    console.error('Error updating invoice status:', error);
    showError(error.message);
  }
}

// Delete invoice
async function deleteInvoice() {
  if (!currentInvoice) return;

  if (!confirm('Are you sure you want to delete this invoice?')) {
    return;
  }

  try {
    const response = await fetch(`/Hsa/invoices/${currentInvoice._id}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to delete invoice');
    }

    // Close modal and refresh invoices
    closeDetailModal();
    await loadInvoices();

    // Show success message
    alert('Invoice deleted successfully');
  } catch (error) {
    console.error('Error deleting invoice:', error);
    showError(error.message);
  }
}

// Remove an item from an existing invoice
async function removeInvoiceItem(invoiceId, itemId) {
  if (!confirm('Are you sure you want to remove this item?')) {
    return;
  }

  try {
    const response = await fetch(`/Hsa/invoices/${invoiceId}/items/${itemId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to remove item');
    }

    // Refresh invoice details
    closeDetailModal();
    await loadInvoices();

    // Show success message
    alert('Item removed successfully');
  } catch (error) {
    console.error('Error removing invoice item:', error);
    showError(error.message);
  }
}

// Search for invoices by contractor name
async function searchContractorInvoices() {
  const contractorName = searchInput.value.trim();

  if (!contractorName) {
    // If search is empty, load all invoices
    await loadInvoices();
    return;
  }

  try {
    const response = await fetch(`/Hsa/invoices/contractor/${contractorName}`);

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to search invoices');
    }

    const data = await response.json();
    displayInvoices(data.data);
  } catch (error) {
    console.error('Error searching invoices:', error);
    showError(error.message);
  }
}

// Show error message
function showError(message) {
  alert(message);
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
