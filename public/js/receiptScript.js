// Receipt Management JavaScript

document.addEventListener('DOMContentLoaded', function () {
  // DOM Elements
  const viewAllBtn = document.getElementById('view-all-btn');
  const newReceiptBtn = document.getElementById('new-receipt-btn');
  const receiptsList = document.getElementById('receipts-list');
  const receiptDetail = document.getElementById('receipt-detail');
  const searchInput = document.getElementById('search-input');
  const searchBtn = document.getElementById('search-btn');
  const receiptModal = document.getElementById('receipt-modal');
  const viewReceiptModal = document.getElementById('view-receipt-modal');
  const receiptForm = document.getElementById('receipt-form');
  const backToListBtn = document.getElementById('back-to-list');
  const closeModalBtns = document.querySelectorAll('.close');
  const cancelBtn = document.getElementById('cancel-btn');
  const closeDetailBtn = document.getElementById('close-detail-btn');
  const contractorSelect = document.getElementById('contractor-select');

  // Event Listeners
  viewAllBtn.addEventListener('click', showAllReceipts);
  newReceiptBtn.addEventListener('click', showNewReceiptModal);
  searchBtn.addEventListener('click', searchReceipts);
  searchInput.addEventListener('keypress', function (e) {
    if (e.key === 'Enter') searchReceipts();
  });
  backToListBtn.addEventListener('click', showAllReceipts);
  receiptForm.addEventListener('submit', handleReceiptSubmit);
  cancelBtn.addEventListener('click', closeReceiptModal);
  closeDetailBtn.addEventListener('click', closeViewReceiptModal);

  // Close modal on X click
  closeModalBtns.forEach((btn) => {
    btn.addEventListener('click', function () {
      receiptModal.style.display = 'none';
      viewReceiptModal.style.display = 'none';
    });
  });

  // Close modal on outside click
  window.addEventListener('click', function (e) {
    if (e.target === receiptModal) {
      receiptModal.style.display = 'none';
    }
    if (e.target === viewReceiptModal) {
      viewReceiptModal.style.display = 'none';
    }
  });

  // Initialize update payment button
  const updatePaymentBtn = document.getElementById('update-payment-btn');
  updatePaymentBtn.addEventListener('click', updatePaidAmount);

  // Initialize delete receipt button
  const deleteReceiptBtn = document.getElementById('delete-receipt-btn');
  deleteReceiptBtn.addEventListener('click', deleteReceipt);

  // Load data on page load
  loadContractors();
  loadAllReceipts();

  // Functions
  function showAllReceipts() {
    viewAllBtn.classList.add('active');
    newReceiptBtn.classList.remove('active');
    receiptsList.classList.add('active');
    receiptDetail.classList.remove('active');
    loadAllReceipts();
  }

  function showNewReceiptModal() {
    document.getElementById('modal-title').textContent = 'Create New Receipt';
    receiptForm.reset();
    receiptModal.style.display = 'block';
    loadContractors();
  }

  function closeReceiptModal() {
    receiptModal.style.display = 'none';
  }

  function closeViewReceiptModal() {
    viewReceiptModal.style.display = 'none';
  }

  function searchReceipts() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    if (!searchTerm) {
      loadAllReceipts();
      return;
    }

    fetch(`/hsa/receipts/contractors/${encodeURIComponent(searchTerm)}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Error searching receipts');
        }
        return response.json();
      })
      .then((data) => {
        renderReceiptsTable(data.data);
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification('Error searching receipts', 'error');
      });
  }

  function loadAllReceipts() {
    fetch('/hsa/receipts')
      .then((response) => {
        if (!response.ok) {
          throw new Error('Error loading receipts');
        }
        return response.json();
      })
      .then((data) => {
        renderReceiptsTable(data.data);
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification('Error loading receipts', 'error');
      });
  }

  function loadContractors() {
    fetch('/hsa/contractors')
      .then((response) => {
        if (!response.ok) {
          throw new Error('Error loading contractors');
        }
        return response.json();
      })
      .then((data) => {
        renderContractorOptions(data.data);
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification('Error loading contractors', 'error');
      });
  }

  function renderContractorOptions(contractors) {
    // Clear existing options except the first one
    while (contractorSelect.options.length > 1) {
      contractorSelect.options.remove(1);
    }

    // Add contractor options
    contractors.forEach((contractor) => {
      const option = document.createElement('option');
      option.value = contractor.name;
      option.textContent = contractor.name;
      contractorSelect.appendChild(option);
    });
  }

  function renderReceiptsTable(receipts) {
    const tbody = document.getElementById('receipts-body');
    tbody.innerHTML = '';

    if (!receipts || receipts.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td colspan="7" style="text-align: center;">No receipts found</td>';
      tbody.appendChild(tr);
      return;
    }

    receipts.forEach((receipt) => {
      const tr = document.createElement('tr');

      // Calculate outstanding amount
      const outstanding = receipt.totalAmount - receipt.paidAmount;

      tr.innerHTML = `
        <td>${receipt._id}</td>
        <td>${receipt.contractorName}</td>
        <td>${receipt.period}</td>
        <td>₹${receipt.totalAmount.toFixed(2)}</td>
        <td>₹${receipt.paidAmount.toFixed(2)}</td>
        <td>₹${outstanding.toFixed(2)}</td>
        <td>
          <button class="secondary-btn view-receipt" data-id="${
            receipt._id
          }">View</button>
          <button class="danger-btn delete-receipt" data-id="${
            receipt._id
          }">Delete</button>
        </td>
      `;

      tbody.appendChild(tr);
    });

    // Add event listeners to view and delete buttons
    document.querySelectorAll('.view-receipt').forEach((btn) => {
      btn.addEventListener('click', function () {
        viewReceiptDetails(this.dataset.id);
      });
    });

    document.querySelectorAll('.delete-receipt').forEach((btn) => {
      btn.addEventListener('click', function () {
        if (confirm('Are you sure you want to delete this receipt?')) {
          deleteReceiptById(this.dataset.id);
        }
      });
    });
  }

  function viewReceiptDetails(receiptId) {
    // Fetch receipt summary details
    fetch(`/hsa/receipts/${receiptId}/summary`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Error loading receipt details');
        }
        return response.json();
      })
      .then((data) => {
        const receipt = data.data;

        // Populate receipt details modal
        document.getElementById('detail-id').textContent = receiptId;
        document.getElementById('detail-contractor').textContent =
          receipt.contractor;
        document.getElementById('detail-period').textContent = receipt.period;
        document.getElementById(
          'detail-total'
        ).textContent = `₹${receipt.totalAmount.toFixed(2)}`;
        document.getElementById(
          'detail-paid'
        ).textContent = `₹${receipt.paidAmount.toFixed(2)}`;
        document.getElementById(
          'detail-outstanding'
        ).textContent = `₹${receipt.outstandingAmount.toFixed(2)}`;
        document.getElementById(
          'detail-dues'
        ).textContent = `₹${receipt.contractorDues}`;
        document.getElementById('paid-amount-update').value =
          receipt.paidAmount;

        // Store the current receipt ID for updates
        document.getElementById('update-payment-btn').dataset.id = receiptId;
        document.getElementById('delete-receipt-btn').dataset.id = receiptId;

        // Load invoices associated with this receipt
        loadReceiptInvoices(receiptId);

        // Show the modal
        viewReceiptModal.style.display = 'block';
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification('Error loading receipt details', 'error');
      });
  }

  function loadReceiptInvoices(receiptId) {
    fetch(`/hsa/receipts/${receiptId}/invoices`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Error loading invoices');
        }
        return response.json();
      })
      .then((data) => {
        renderInvoicesTable(data.data.invoices);
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification('Error loading invoices', 'error');
      });
  }

  function renderInvoicesTable(invoices) {
    const tbody = document.getElementById('detail-invoices-body');
    tbody.innerHTML = '';

    if (!invoices || invoices.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td colspan="5" style="text-align: center;">No invoices found for this period</td>';
      tbody.appendChild(tr);
      return;
    }

    invoices.forEach((invoice) => {
      const tr = document.createElement('tr');

      const date = new Date(invoice.date);
      const formattedDate = `${date.getDate().toString().padStart(2, '0')}/${(
        date.getMonth() + 1
      )
        .toString()
        .padStart(2, '0')}/${date.getFullYear()}`;

      tr.innerHTML = `
        <td>${invoice._id}</td>
        <td>${formattedDate}</td>
        <td>₹${invoice.totalAmount.toFixed(2)}</td>
        <td>${invoice.status}</td>
        <td>
          <button class="secondary-btn view-invoice" data-id="${
            invoice._id
          }">View</button>
        </td>
      `;

      tbody.appendChild(tr);
    });

    // Add event listeners to view invoice buttons
    document.querySelectorAll('.view-invoice').forEach((btn) => {
      btn.addEventListener('click', function () {
        window.location.href = `/hsa/invoice#${this.dataset.id}`;
      });
    });
  }

  function handleReceiptSubmit(e) {
    e.preventDefault();

    const formData = {
      contractorName: contractorSelect.value,
      periodType: document.getElementById('period-type-select').value,
      periodCount: parseInt(
        document.getElementById('period-count-input').value
      ),
      paidAmount: parseFloat(
        document.getElementById('paid-amount-input').value
      ),
    };

    fetch('/hsa/receipts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(formData),
    })
      .then((response) => {
        if (!response.ok) {
          return response.json().then((data) => {
            throw new Error(data.message || 'Error creating receipt');
          });
        }
        return response.json();
      })
      .then((data) => {
        showNotification('Receipt created successfully', 'success');
        closeReceiptModal();
        loadAllReceipts();
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification(error.message, 'error');
      });
  }

  function updatePaidAmount() {
    const receiptId = document.getElementById('update-payment-btn').dataset.id;
    const paidAmount = parseFloat(
      document.getElementById('paid-amount-update').value
    );

    fetch(`/hsa/receipts/${receiptId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ paidAmount }),
    })
      .then((response) => {
        if (!response.ok) {
          return response.json().then((data) => {
            throw new Error(data.message || 'Error updating receipt');
          });
        }
        return response.json();
      })
      .then((data) => {
        showNotification('Receipt updated successfully', 'success');
        // Update the displayed values
        document.getElementById(
          'detail-paid'
        ).textContent = `₹${paidAmount.toFixed(2)}`;
        const totalAmount = parseFloat(
          document.getElementById('detail-total').textContent.replace('₹', '')
        );
        document.getElementById('detail-outstanding').textContent = `₹${(
          totalAmount - paidAmount
        ).toFixed(2)}`;

        // Reload all receipts to reflect changes
        loadAllReceipts();
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification(error.message, 'error');
      });
  }

  function deleteReceipt() {
    const receiptId = document.getElementById('delete-receipt-btn').dataset.id;
    if (confirm('Are you sure you want to delete this receipt?')) {
      deleteReceiptById(receiptId);
      // Close modal first to prevent further interactions with deleted data
      closeViewReceiptModal();
    }
  }

  function deleteReceiptById(receiptId) {
    fetch(`/hsa/receipts/${receiptId}`, {
      method: 'DELETE',
    })
      .then((response) => {
        if (!response.ok) {
          // Handle non-OK responses
          try {
            return response.json().then((data) => {
              throw new Error(data.message || 'Error deleting receipt');
            });
          } catch (err) {
            throw new Error('Error deleting receipt');
          }
        }

        // Check if there's actually content to parse
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          return response.text().then((text) => {
            // Only try to parse as JSON if there's actual content
            if (text && text.trim()) {
              try {
                return JSON.parse(text);
              } catch (e) {
                // If JSON parsing fails, just return success
                return { status: 'success' };
              }
            } else {
              // Empty response is fine for DELETE
              return { status: 'success' };
            }
          });
        } else {
          // No JSON content, just consider it success
          return { status: 'success' };
        }
      })
      .then((data) => {
        showNotification('Receipt deleted successfully', 'success');
        loadAllReceipts();
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification(error.message || 'Error processing request', 'error');
      });
  }

  // Notification system
  function showNotification(message, type) {
    // Create notification element if it doesn't exist
    let notification = document.getElementById('notification');
    if (!notification) {
      notification = document.createElement('div');
      notification.id = 'notification';
      document.body.appendChild(notification);

      // Style the notification
      notification.style.position = 'fixed';
      notification.style.bottom = '20px';
      notification.style.right = '20px';
      notification.style.padding = '10px 20px';
      notification.style.borderRadius = '4px';
      notification.style.color = 'white';
      notification.style.zIndex = '1001';
      notification.style.boxShadow = '0 2px 4px rgba(0,0,0,0.2)';
      notification.style.transition = 'all 0.3s ease';
      notification.style.opacity = '0';
    }

    // Set notification type
    if (type === 'success') {
      notification.style.backgroundColor = '#4CAF50';
    } else if (type === 'error') {
      notification.style.backgroundColor = '#F44336';
    } else {
      notification.style.backgroundColor = '#2196F3';
    }

    // Set message and show notification
    notification.textContent = message;
    notification.style.opacity = '1';

    // Hide notification after 3 seconds
    setTimeout(() => {
      notification.style.opacity = '0';
      setTimeout(() => {
        notification.remove();
      }, 300);
    }, 3000);
  }
});
