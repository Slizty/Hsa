// Receipt Management JavaScript

document.addEventListener('DOMContentLoaded', function () {
  // Global variables
  let currentReceipts = []; // Receipts for the current page
  let currentPage = 1;
  let totalPages = 1;

  // Status translations
  const statusTranslations = {
    pending: 'قيد الانتظار',
    paid: 'مدفوع',
    cancelled: 'ملغي',
  };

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

  // Pagination elements
  const prevPageBtn = document.getElementById('receipts-prev-page');
  const nextPageBtn = document.getElementById('receipts-next-page');
  const pageInfo = document.getElementById('receipts-page-info');

  // Date input elements
  const startDateInput = document.getElementById('start-date-input');
  const endDateInput = document.getElementById('end-date-input');

  // Event Listeners
  viewAllBtn.addEventListener('click', showAllReceipts);
  newReceiptBtn.addEventListener('click', showNewReceiptModal);
  searchInput.addEventListener('input', searchReceipts);
  backToListBtn.addEventListener('click', showAllReceipts);
  if (prevPageBtn) {
    prevPageBtn.addEventListener('click', function () {
      if (currentPage > 1) {
        loadReceipts(currentPage - 1);
      }
    });
  }
  if (nextPageBtn) {
    nextPageBtn.addEventListener('click', function () {
      if (currentPage < totalPages) {
        loadReceipts(currentPage + 1);
      }
    });
  }
  receiptForm.addEventListener('submit', handleReceiptSubmit);
  cancelBtn.addEventListener('click', closeReceiptModal);
  closeDetailBtn.addEventListener('click', closeViewReceiptModal);

  // Date validation event listeners
  startDateInput.addEventListener('change', validateDateRange);
  endDateInput.addEventListener('change', validateDateRange);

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

  // Get modal elements
  const deleteConfirmationModal = document.getElementById(
    'delete-confirmation-modal'
  );

  // Get delete confirmation elements
  const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
  const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
  let receiptToDelete = null;

  // Close modal on X click
  closeModalBtns.forEach((btn) => {
    btn.addEventListener('click', function () {
      receiptModal.style.display = 'none';
      viewReceiptModal.style.display = 'none';
      deleteConfirmationModal.style.display = 'none';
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
    if (e.target === deleteConfirmationModal) {
      deleteConfirmationModal.style.display = 'none';
    }
  });

  // Add event listeners for delete confirmation
  confirmDeleteBtn.addEventListener('click', confirmDelete);
  cancelDeleteBtn.addEventListener('click', () => {
    deleteConfirmationModal.style.display = 'none';
  });

  // Load data on page load
  loadContractors();
  loadReceipts(1);

  // Functions
  function showAllReceipts() {
    viewAllBtn.classList.add('active');
    newReceiptBtn.classList.remove('active');
    receiptsList.classList.add('active');
    receiptDetail.classList.remove('active');
    loadReceipts(1);
  }

  function showNewReceiptModal() {
    document.getElementById('modal-title').textContent = 'Create New Receipt';
    receiptForm.reset();

    // Set default dates (today and one week ago)
    const today = new Date();
    const oneWeekAgo = new Date(today);
    oneWeekAgo.setDate(today.getDate() - 7);

    startDateInput.value = formatDateForInput(oneWeekAgo);
    endDateInput.value = formatDateForInput(today);

    receiptModal.style.display = 'block';
    loadContractors();
  }

  function formatDateForInput(date) {
    return date.toISOString().split('T')[0];
  }

  function validateDateRange() {
    const startDate = new Date(startDateInput.value);
    const endDate = new Date(endDateInput.value);

    // Clear any previous custom validity
    startDateInput.setCustomValidity('');
    endDateInput.setCustomValidity('');

    if (startDateInput.value && endDateInput.value) {
      if (startDate >= endDate) {
        endDateInput.setCustomValidity('End date must be after start date');
        showNotification('End date must be after start date', 'error');
      } else {
        endDateInput.setCustomValidity('');
      }
    }
  }

  function closeReceiptModal() {
    receiptModal.style.display = 'none';
  }

  function closeViewReceiptModal() {
    viewReceiptModal.style.display = 'none';
  }

  // Debounced server-side search
  let searchTimeout = null;
  function searchReceipts() {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => loadReceipts(1), 300);
  }

  function updateReceiptsPagination() {
    if (pageInfo) {
      pageInfo.textContent = `الصفحة ${currentPage} من ${totalPages || 1}`;
    }
    if (prevPageBtn) {
      prevPageBtn.disabled = currentPage <= 1;
    }
    if (nextPageBtn) {
      nextPageBtn.disabled = currentPage >= totalPages;
    }
  }

  function loadReceipts(page) {
    if (page === undefined) page = currentPage;

    const params = new URLSearchParams({ page, limit: 20 });
    const searchTerm = searchInput.value.trim();
    if (searchTerm) {
      params.set('search', searchTerm);
    }

    fetch(`/hsa/receipts?${params.toString()}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Error loading receipts');
        }
        return response.json();
      })
      .then((data) => {
        currentReceipts = data.data || [];
        currentPage = data.page || 1;
        totalPages = data.totalPages || 1;
        renderReceiptsTable(currentReceipts);
        updateReceiptsPagination();
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification('Error loading receipts', 'error');
        currentReceipts = [];
        renderReceiptsTable([]);
        updateReceiptsPagination();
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
        const contractors = data.data;
        contractorSelect.innerHTML =
          '<option value="">Select a contractor</option>';
        contractors.forEach((contractor) => {
          const option = document.createElement('option');
          option.value = contractor.name;
          option.textContent = contractor.name;
          contractorSelect.appendChild(option);
        });
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification('Error loading contractors', 'error');
      });
  }

  function renderReceiptsTable(receipts) {
    const tbody = document.getElementById('receipts-body');
    tbody.innerHTML = '';

    if (!receipts || receipts.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td colspan="6" style="text-align: center;">لا توجد التزامات</td>';
      tbody.appendChild(tr);
      return;
    }

    receipts.forEach((receipt) => {
      const tr = document.createElement('tr');

      // Calculate outstanding amount
      const outstanding = receipt.totalAmount - receipt.paidAmount;

      tr.innerHTML = `
        <td>${escapeHtml(receipt.contractorName)}</td>
        <td>${escapeHtml(receipt.period)}</td>
        <td>₹${receipt.totalAmount.toFixed(2)}</td>
        <td>₹${receipt.paidAmount.toFixed(2)}</td>
        <td>₹${outstanding.toFixed(2)}</td>
        <td>
          <button class="view-btn" data-id="${receipt._id}">عرض</button>
          <button class="delete-btn" data-id="${receipt._id}">مسح</button>
        </td>
      `;

      tbody.appendChild(tr);
    });

    // Add event listeners to view and delete buttons
    document.querySelectorAll('.view-btn').forEach((btn) => {
      btn.addEventListener('click', function () {
        viewReceiptDetails(this.dataset.id);
      });
    });

    document.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', function () {
        receiptToDelete = this.dataset.id;
        deleteConfirmationModal.style.display = 'block';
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
        '<td colspan="5" style="text-align: center;">لا توجد مستخلصات لهذه الفترة</td>';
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

      // Create status dropdown for each invoice
      const statusOptions = ['pending', 'paid', 'cancelled'];
      const statusDropdown = document.createElement('select');
      statusDropdown.className = 'invoice-status-select';
      statusDropdown.dataset.id = invoice._id;

      statusOptions.forEach((status) => {
        const option = document.createElement('option');
        option.value = status;
        option.textContent = statusTranslations[status] || status;
        if (status === invoice.status) {
          option.selected = true;
        }
        statusDropdown.appendChild(option);
      });

      // Add change event listener to status dropdown
      statusDropdown.addEventListener('change', function () {
        updateInvoiceStatus(invoice._id, this.value);
      });

      tr.innerHTML = `
        <td>${invoice._id}</td>
        <td>${formattedDate}</td>
        <td>₹${invoice.totalAmount.toFixed(2)}</td>
        <td class="status-cell"></td>
        <td>
          <button class="view-invoice-btn" data-id="${invoice._id}">عرض</button>
        </td>
      `;

      // Add the status dropdown to the status cell
      tr.querySelector('.status-cell').appendChild(statusDropdown);

      tbody.appendChild(tr);

      // Add event listeners to view invoice buttons
      tr.querySelector('.view-invoice-btn').addEventListener(
        'click',
        function () {
          viewInvoiceInModal(invoice._id);
        }
      );
    });
  }

  function updateInvoiceStatus(invoiceId, newStatus) {
    fetch(`/hsa/invoices/${invoiceId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: newStatus }),
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Error updating invoice status');
        }
        return response.json();
      })
      .then((data) => {
        showNotification('Invoice status updated successfully', 'success');
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification('Error updating invoice status', 'error');
      });
  }

  function viewInvoiceInModal(invoiceId) {
    // Create a modal to display invoice details
    let invoiceViewModal = document.getElementById('invoice-view-modal');

    if (!invoiceViewModal) {
      // Create the modal if it doesn't exist
      invoiceViewModal = document.createElement('div');
      invoiceViewModal.id = 'invoice-view-modal';
      invoiceViewModal.className = 'modal';

      const modalContent = document.createElement('div');
      modalContent.className = 'modal-content';

      const closeSpan = document.createElement('span');
      closeSpan.className = 'close';
      closeSpan.innerHTML = '&times;';
      closeSpan.onclick = function () {
        invoiceViewModal.style.display = 'none';
      };

      const modalTitle = document.createElement('h2');
      modalTitle.textContent = 'Invoice Details';

      const invoiceDetailsDiv = document.createElement('div');
      invoiceDetailsDiv.id = 'invoice-details-container';

      modalContent.appendChild(closeSpan);
      modalContent.appendChild(modalTitle);
      modalContent.appendChild(invoiceDetailsDiv);
      invoiceViewModal.appendChild(modalContent);

      document.body.appendChild(invoiceViewModal);

      // Close when clicking outside
      window.addEventListener('click', function (event) {
        if (event.target === invoiceViewModal) {
          invoiceViewModal.style.display = 'none';
        }
      });
    }

    // Fetch and display invoice details
    fetch(`/hsa/invoices/${invoiceId}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Error loading invoice details');
        }
        return response.json();
      })
      .then((data) => {
        const invoice = data.data;
        const detailsContainer = document.getElementById(
          'invoice-details-container'
        );

        // Format date
        const date = new Date(invoice.date);
        const formattedDate = `${date.getDate().toString().padStart(2, '0')}/${(
          date.getMonth() + 1
        )
          .toString()
          .padStart(2, '0')}/${date.getFullYear()}`;

        let itemsHtml = '';
        invoice.items.forEach((item) => {
          itemsHtml += `
            <tr>
              <td>${escapeHtml(item.equipmentName)}</td>
              <td>${escapeHtml(item.equipmentType)}</td>
              <td>${item.amount}</td>
              <td>₹${item.unitPrice.toFixed(2)}</td>
              <td>₹${item.totalPrice.toFixed(2)}</td>
            </tr>
          `;
        });

        detailsContainer.innerHTML = `
          <div class="invoice-detail-section">
            <div class="detail-row">
              <span class="label">Invoice ID:</span>
              <span>${invoice._id}</span>
            </div>
            <div class="detail-row">
              <span class="label">Contractor:</span>
              <span>${escapeHtml(invoice.contractorName)}</span>
            </div>
            <div class="detail-row">
              <span class="label">Date:</span>
              <span>${formattedDate}</span>
            </div>
            <div class="detail-row">
              <span class="label">Status:</span>
              <span class="status-pill status-${escapeHtml(invoice.status)}">${
          escapeHtml(invoice.status)
        }</span>
            </div>
          </div>
          
          <h3>Items</h3>
          <div class="table-container">
            <table class="invoice-items-table">
              <thead>
                <tr>
                  <th>Equipment</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Unit Price</th>
                  <th>Total Price</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="4" class="total-label">Total Amount:</td>
                  <td class="total-value">₹${invoice.totalAmount.toFixed(
                    2
                  )}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          
          <div class="invoice-actions">
            <button class="close-invoice-btn">Close</button>
          </div>
        `;

        // Add event listener to close button
        detailsContainer
          .querySelector('.close-invoice-btn')
          .addEventListener('click', function () {
            invoiceViewModal.style.display = 'none';
          });

        // Show the modal
        invoiceViewModal.style.display = 'block';
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification('Error loading invoice details', 'error');
      });
  }

  function handleReceiptSubmit(e) {
    e.preventDefault();

    // Validate date range before submitting
    const startDate = new Date(startDateInput.value);
    const endDate = new Date(endDateInput.value);

    if (startDate >= endDate) {
      showNotification('يجب أن يكون تاريخ النهاية بعد تاريخ البداية', 'error');
      return;
    }

    const formData = {
      contractorName: contractorSelect.value,
      startDate: startDateInput.value,
      endDate: endDateInput.value,
      paidAmount:
        parseFloat(document.getElementById('paid-amount-input').value) || 0,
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
        showNotification('تم إنشاء الالتزام بنجاح', 'success');
        closeReceiptModal();
        loadReceipts();
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification(error.message, 'error');
      });
  }

  function updatePaidAmount() {
    const receiptId = document.getElementById('update-payment-btn').dataset.id;
    const newPaidAmount = parseFloat(
      document.getElementById('paid-amount-update').value
    );

    if (isNaN(newPaidAmount) || newPaidAmount < 0) {
      showNotification('الرجاء إدخال مبلغ صحيح', 'error');
      return;
    }

    fetch(`/hsa/receipts/${receiptId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ paidAmount: newPaidAmount }),
    })
      .then((response) => {
        if (!response.ok) {
          return response.json().then((data) => {
            throw new Error(data.message || 'Error updating paid amount');
          });
        }
        return response.json();
      })
      .then((data) => {
        showNotification('تم تحديث المبلغ المدفوع بنجاح', 'success');
        closeViewReceiptModal();
        loadReceipts();
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification(error.message, 'error');
      });
  }

  function deleteReceipt() {
    deleteConfirmationModal.style.display = 'block';
  }

  function confirmDelete() {
    if (!receiptToDelete) {
      showNotification('لم يتم اختيار التزام للحذف', 'error');
      return;
    }

    fetch(`/hsa/receipts/${receiptToDelete}`, {
      method: 'DELETE',
    })
      .then((response) => {
        if (!response.ok) {
          // Try to parse error response as JSON, but handle cases where it's not JSON
          return response.text().then((text) => {
            try {
              const data = JSON.parse(text);
              throw new Error(data.message || 'Error deleting receipt');
            } catch (e) {
              throw new Error('Error deleting receipt');
            }
          });
        }
        // For successful deletion, don't try to parse response if it's empty
        return response.text().then((text) => {
          return text ? JSON.parse(text) : {};
        });
      })
      .then(() => {
        showNotification('تم حذف الالتزام بنجاح', 'success');
        deleteConfirmationModal.style.display = 'none';
        closeViewReceiptModal();
        loadReceipts();
        receiptToDelete = null;
      })
      .catch((error) => {
        console.error('Error:', error);
        showNotification(error.message, 'error');
        receiptToDelete = null;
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
      notification.style.direction = 'rtl'; // Add RTL support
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

  // Update success/error messages
  function updateMessages() {
    const messages = {
      'Receipt created successfully': 'تم إنشاء الالتزام بنجاح',
      'Error creating receipt': 'خطأ في إنشاء الالتزام',
      'Paid amount updated successfully': 'تم تحديث المبلغ المدفوع بنجاح',
      'Error updating paid amount': 'خطأ في تحديث المبلغ المدفوع',
      'Receipt deleted successfully': 'تم حذف الالتزام بنجاح',
      'Error deleting receipt': 'خطأ في حذف الالتزام',
      'Error loading receipts': 'خطأ في تحميل الالتزامات',
      'Error loading contractors': 'خطأ في تحميل المقاولين',
      'Error loading receipt details': 'خطأ في تحميل تفاصيل الالتزام',
      'Error loading invoices': 'خطأ في تحميل المستخلصات',
      'Please enter a valid paid amount': 'الرجاء إدخال مبلغ صحيح',
      'No receipt selected for deletion': 'لم يتم اختيار التزام للحذف',
    };

    return messages;
  }
});
