class PrintInvoiceModal {
  constructor() {
    this.selectedContractors = new Map(); // contractorName -> {contractor, selectedInvoices}
    this.allContractors = [];
    this.allInvoices = [];
    this.modalElements = {};
    this.init();
  }

  async init() {
    try {
      this.initializeElements();
      this.bindEvents();
    } catch (error) {
      console.error('Error initializing PrintInvoiceModal:', error);
    }
  }

  initializeElements() {
    this.modalElements = {
      printBtn: document.getElementById('print-btn'),
      printModal: document.getElementById('print-modal'),
      closePrintModal: document.getElementById('close-print-modal'),
      generateExcelBtn: document.getElementById('generate-excel-btn'),
      cancelPrintBtn: document.getElementById('cancel-print-btn'),
      totalInvoicesSelected: document.getElementById('total-invoices-selected'),
      totalAmountSelected: document.getElementById('total-amount-selected'),
      printSummary: document.getElementById('print-summary'),
      invoicesSelection: document.getElementById('invoices-selection'),
    };

    // Log any missing elements to help with debugging
    Object.entries(this.modalElements).forEach(([key, element]) => {
      if (!element) {
        console.warn(`Missing element: ${key}`);
      }
    });
  }

  async loadData() {
    try {
      // Show loading state in the modal
      if (this.modalElements.invoicesSelection) {
        this.modalElements.invoicesSelection.innerHTML =
          '<div class="loading">Loading data...</div>';
      }

      // Load contractors and invoices
      const [contractorsRes, invoicesRes] = await Promise.all([
        fetch('/hsa/contractors'),
        fetch('/hsa/invoices/summaries'),
      ]);

      if (!contractorsRes.ok || !invoicesRes.ok) {
        throw new Error('Failed to load data');
      }

      const contractorsData = await contractorsRes.json();
      const invoicesData = await invoicesRes.json();

      this.allContractors = contractorsData.data || [];
      this.allInvoices = invoicesData.data || [];

      // Clear the loading state
      if (this.modalElements.invoicesSelection) {
        this.modalElements.invoicesSelection.innerHTML = '';
      }
    } catch (error) {
      console.error('Error loading data:', error);
      showNotification('Error loading data for print modal', 'error');

      // Show error state in the modal
      if (this.modalElements.invoicesSelection) {
        this.modalElements.invoicesSelection.innerHTML =
          '<div class="error">Failed to load data. Please try again.</div>';
      }
    }
  }

  bindEvents() {
    if (!this.modalElements.printBtn || !this.modalElements.printModal) {
      console.error('Required modal elements not found');
      return;
    }

    this.modalElements.printBtn.addEventListener('click', () =>
      this.openModal()
    );

    if (this.modalElements.closePrintModal) {
      this.modalElements.closePrintModal.addEventListener('click', () =>
        this.closeModal()
      );
    }

    if (this.modalElements.cancelPrintBtn) {
      this.modalElements.cancelPrintBtn.addEventListener('click', () =>
        this.closeModal()
      );
    }

    if (this.modalElements.generateExcelBtn) {
      this.modalElements.generateExcelBtn.addEventListener('click', () =>
        this.generateExcel()
      );
    }

    // Close modal when clicking outside
    this.modalElements.printModal.addEventListener('click', (e) => {
      if (e.target === this.modalElements.printModal) this.closeModal();
    });
  }

  async openModal() {
    if (!this.modalElements.printModal) return;

    this.modalElements.printModal.style.display = 'block';
    document.body.style.overflow = 'hidden'; // Prevent background scrolling

    // Reset selections
    this.selectedContractors.clear();
    this.updateSummary();

    // Reload data before showing content
    await this.loadData();
    this.renderContractorsList();
  }

  closeModal() {
    if (!this.modalElements.printModal) return;

    this.modalElements.printModal.style.display = 'none';
    document.body.style.overflow = ''; // Restore background scrolling
    this.selectedContractors.clear();
    this.updateSummary();
  }

  updateSummary() {
    const summary = {
      invoices: 0,
      totalAmount: 0,
    };

    this.selectedContractors.forEach((data) => {
      if (data.selectedInvoices.length > 0) {
        summary.invoices += data.selectedInvoices.length;
        summary.totalAmount += data.selectedInvoices.reduce(
          (sum, invoice) => sum + invoice.totalAmount,
          0
        );
      }
    });

    if (this.modalElements.totalInvoicesSelected) {
      this.modalElements.totalInvoicesSelected.textContent = summary.invoices;
    }

    if (this.modalElements.totalAmountSelected) {
      this.modalElements.totalAmountSelected.textContent = `₹${summary.totalAmount.toFixed(
        2
      )}`;
    }

    if (this.modalElements.printSummary) {
      this.modalElements.printSummary.classList.toggle(
        'hidden',
        summary.invoices === 0
      );
    }
  }

  renderContractorsList() {
    if (!this.modalElements.invoicesSelection) return;

    const container = this.modalElements.invoicesSelection;
    container.innerHTML = '';

    // Sort contractors by latest invoice date (most recent first)
    const contractorsWithLatest = this.allContractors.map((contractor) => {
      const contractorInvoices = this.allInvoices.filter(
        (i) => i.contractorName === contractor.name
      );
      const latestDate = contractorInvoices.length > 0
        ? Math.max(...contractorInvoices.map((i) => new Date(i.date).getTime()))
        : 0;
      return { contractor, latestDate };
    });
    contractorsWithLatest.sort((a, b) => b.latestDate - a.latestDate);

    contractorsWithLatest.forEach(({ contractor }) => {
      const contractorDiv = document.createElement('div');
      contractorDiv.className = 'contractor-selection-item';

      const contractorInvoices = this.allInvoices.filter(
        (i) => i.contractorName === contractor.name
      );

      contractorDiv.innerHTML = `
        <div class="contractor-header">
          <label class="contractor-checkbox">
            <input type="checkbox" class="contractor-cb" data-contractor="${
              escapeHtml(contractor.name)
            }">
            <span class="contractor-name">${escapeHtml(contractor.name)}</span>
            <span class="contractor-dues">Dues: ₹${contractor.dues.toFixed(
              2
            )}</span>
          </label>
        </div>
        <div class="invoices-list" id="invoices-${
          escapeHtml(contractor.name)
        }" style="display: none;">
          ${
            contractorInvoices.length > 0
              ? contractorInvoices
                  .map(
                    (invoice) => `
                <div class="invoice-item">
                  <label class="invoice-checkbox">
                    <input type="checkbox" class="invoice-cb" 
                           data-contractor="${escapeHtml(contractor.name)}" 
                           data-invoice-id="${invoice._id}"
                           data-total-amount="${invoice.totalAmount}"
                           data-status="${escapeHtml(invoice.status)}">
                    <div class="invoice-details">
                      <div class="invoice-main">
                        <span class="invoice-date">${new Date(
                          invoice.date
                        ).toLocaleDateString()}</span>
                        <span class="invoice-site">Site: ${escapeHtml(invoice.site)}</span>
                      </div>
                      <div class="invoice-info">
                        <span class="invoice-amount">₹${invoice.totalAmount.toFixed(
                          2
                        )}</span>
                        <span class="invoice-status status-${escapeHtml(invoice.status)}">${
                      escapeHtml(invoice.status)
                    }</span>
                      </div>
                    </div>
                  </label>
                </div>
              `
                  )
                  .join('')
              : '<p class="no-invoices">No invoices available</p>'
          }
        </div>
      `;

      container.appendChild(contractorDiv);
    });

    this.bindSelectionEvents();
  }

  bindSelectionEvents() {
    // Contractor checkbox events
    document.querySelectorAll('.contractor-cb').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const contractorName = e.target.dataset.contractor;
        const invoicesDiv = document.getElementById(
          `invoices-${contractorName}`
        );

        if (e.target.checked) {
          invoicesDiv.style.display = 'block';
          const contractor = this.allContractors.find(
            (c) => c.name === contractorName
          );
          this.selectedContractors.set(contractorName, {
            contractor: contractor,
            selectedInvoices: [],
          });
        } else {
          invoicesDiv.style.display = 'none';
          this.selectedContractors.delete(contractorName);
          // Uncheck all invoices for this contractor
          document
            .querySelectorAll(
              `.invoice-cb[data-contractor="${contractorName}"]`
            )
            .forEach((icb) => (icb.checked = false));
        }

        this.updateSummary();
      });
    });

    // Invoice checkbox events
    document.querySelectorAll('.invoice-cb').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const contractorName = e.target.dataset.contractor;
        const invoiceId = e.target.dataset.invoiceId;

        if (this.selectedContractors.has(contractorName)) {
          const contractorData = this.selectedContractors.get(contractorName);
          const invoice = this.allInvoices.find((i) => i._id === invoiceId);

          if (e.target.checked) {
            contractorData.selectedInvoices.push(invoice);
          } else {
            contractorData.selectedInvoices =
              contractorData.selectedInvoices.filter(
                (i) => i._id !== invoiceId
              );
          }

          // If no invoices selected, uncheck contractor
          if (contractorData.selectedInvoices.length === 0) {
            const contractorCb = document.querySelector(
              `.contractor-cb[data-contractor="${contractorName}"]`
            );
            if (contractorCb) {
              contractorCb.checked = false;
              document.getElementById(
                `invoices-${contractorName}`
              ).style.display = 'none';
              this.selectedContractors.delete(contractorName);
            }
          }
        }

        this.updateSummary();
      });
    });
  }

  async generateExcel() {
    if (this.selectedContractors.size === 0) {
      showNotification(
        'Please select at least one contractor and invoice',
        'warning'
      );
      return;
    }

    const hasInvoices = Array.from(this.selectedContractors.values()).some(
      (data) => data.selectedInvoices.length > 0
    );

    if (!hasInvoices) {
      showNotification('Please select at least one invoice', 'warning');
      return;
    }

    try {
      // Show loading state
      const generateBtn = this.modalElements.generateExcelBtn;
      if (!generateBtn) {
        throw new Error('Generate button not found');
      }

      const originalText = generateBtn.innerHTML;
      generateBtn.innerHTML =
        '<i class="fas fa-spinner fa-spin"></i> Generating...';
      generateBtn.disabled = true;

      try {
        // Collect all selected invoices
        const selectedInvoices = [];
        this.selectedContractors.forEach((data, contractorName) => {
          data.selectedInvoices.forEach((invoice) => {
            selectedInvoices.push({
              ...invoice,
              contractorName: contractorName,
            });
          });
        });

        // Generate Excel files one by one
        for (let i = 0; i < selectedInvoices.length; i++) {
          const invoice = selectedInvoices[i];

          const response = await fetch('/hsa/invoices/generate-excel', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ invoiceId: invoice._id }),
          });

          if (!response.ok) {
            throw new Error(
              `Failed to generate Excel file for invoice ${invoice._id}`
            );
          }

          const blob = await response.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;

          // Format date for filename (dd-mm-yyyy)
          const invoiceDate = new Date(invoice.date);
          const formattedDate = `${invoiceDate
            .getDate()
            .toString()
            .padStart(2, '0')}-${(invoiceDate.getMonth() + 1)
            .toString()
            .padStart(2, '0')}-${invoiceDate.getFullYear()}`;

          a.download = `${invoice.contractorName}_${formattedDate}_${invoice.site}.xlsx`;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);

          // Small delay between downloads to prevent browser blocking
          if (i < selectedInvoices.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
        }

        showNotification(
          `${selectedInvoices.length} Excel files generated successfully!`,
          'success'
        );
      } finally {
        // Reset button state - this will run whether there was an error or not
        generateBtn.innerHTML = originalText;
        generateBtn.disabled = false;
      }
    } catch (error) {
      console.error('Error generating Excel:', error);
      showNotification('Error generating Excel files', 'error');

      // Reset button state if the button exists
      if (this.modalElements.generateExcelBtn) {
        this.modalElements.generateExcelBtn.innerHTML =
          '<i class="fas fa-file-download"></i> Generate Excel';
        this.modalElements.generateExcelBtn.disabled = false;
      }
    }
  }
}

// Initialize the print invoice modal
new PrintInvoiceModal();
