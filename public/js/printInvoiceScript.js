class PrintInvoiceModal {
  constructor() {
    this.selectedContractors = new Map(); // contractorName -> {contractor, selectedInvoices}
    this.allContractors = [];
    this.allInvoices = [];
    this.init();
  }

  async init() {
    await this.loadData();
    this.bindEvents();
  }

  async loadData() {
    try {
      // Load contractors and invoices
      const [contractorsRes, invoicesRes] = await Promise.all([
        fetch('/hsa/contractors'),
        fetch('/hsa/invoices'),
      ]);

      if (!contractorsRes.ok || !invoicesRes.ok) {
        throw new Error('Failed to load data');
      }

      const contractorsData = await contractorsRes.json();
      const invoicesData = await invoicesRes.json();

      this.allContractors = contractorsData.data || [];
      this.allInvoices = invoicesData.data || [];
    } catch (error) {
      console.error('Error loading data:', error);
      showNotification('Error loading data for print modal', 'error');
    }
  }

  bindEvents() {
    const printBtn = document.getElementById('print-btn');
    const printModal = document.getElementById('print-modal');
    const closePrintModal = document.getElementById('close-print-modal');
    const generateExcelBtn = document.getElementById('generate-excel-btn');
    const cancelPrintBtn = document.getElementById('cancel-print-btn');

    printBtn.addEventListener('click', () => this.openModal());
    closePrintModal.addEventListener('click', () => this.closeModal());
    cancelPrintBtn.addEventListener('click', () => this.closeModal());
    generateExcelBtn.addEventListener('click', () => this.generateExcel());

    // Close modal when clicking outside
    printModal.addEventListener('click', (e) => {
      if (e.target === printModal) this.closeModal();
    });
  }

  openModal() {
    const modal = document.getElementById('print-modal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden'; // Prevent background scrolling
    this.renderContractorsList();
    this.updateSummary();
  }

  closeModal() {
    const modal = document.getElementById('print-modal');
    modal.style.display = 'none';
    document.body.style.overflow = ''; // Restore background scrolling
    this.selectedContractors.clear();
    this.updateSummary();
  }

  updateSummary() {
    const summary = {
      contractors: 0,
      invoices: 0,
      totalAmount: 0,
    };

    this.selectedContractors.forEach((data) => {
      if (data.selectedInvoices.length > 0) {
        summary.contractors++;
        summary.invoices += data.selectedInvoices.length;
        summary.totalAmount += data.selectedInvoices.reduce(
          (sum, invoice) => sum + invoice.totalAmount,
          0
        );
      }
    });

    document.getElementById('total-contractors-selected').textContent =
      summary.contractors;
    document.getElementById('total-invoices-selected').textContent =
      summary.invoices;
    document.getElementById(
      'total-amount-selected'
    ).textContent = `₹${summary.totalAmount.toFixed(2)}`;

    const summaryElement = document.getElementById('print-summary');
    summaryElement.classList.toggle('hidden', summary.contractors === 0);
  }

  renderContractorsList() {
    const container = document.getElementById('invoices-selection');
    container.innerHTML = '';

    this.allContractors.forEach((contractor) => {
      const contractorDiv = document.createElement('div');
      contractorDiv.className = 'contractor-selection-item';

      const contractorInvoices = this.allInvoices.filter(
        (i) => i.contractorName === contractor.name
      );

      contractorDiv.innerHTML = `
        <div class="contractor-header">
          <label class="contractor-checkbox">
            <input type="checkbox" class="contractor-cb" data-contractor="${
              contractor.name
            }">
            <span class="contractor-name">${contractor.name}</span>
            <span class="contractor-dues">Dues: ₹${contractor.dues.toFixed(
              2
            )}</span>
          </label>
        </div>
        <div class="invoices-list" id="invoices-${
          contractor.name
        }" style="display: none;">
          ${
            contractorInvoices.length > 0
              ? contractorInvoices
                  .map(
                    (invoice) => `
                <div class="invoice-item">
                  <label class="invoice-checkbox">
                    <input type="checkbox" class="invoice-cb" 
                           data-contractor="${contractor.name}" 
                           data-invoice-id="${invoice._id}"
                           data-total-amount="${invoice.totalAmount}"
                           data-status="${invoice.status}">
                    <div class="invoice-details">
                      <div class="invoice-main">
                        <span class="invoice-date">${new Date(
                          invoice.date
                        ).toLocaleDateString()}</span>
                        <span class="invoice-site">Site: ${invoice.site}</span>
                      </div>
                      <div class="invoice-info">
                        <span class="invoice-amount">₹${invoice.totalAmount.toFixed(
                          2
                        )}</span>
                        <span class="invoice-status status-${invoice.status}">${
                      invoice.status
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
        const totalAmount = parseFloat(e.target.dataset.totalAmount);
        const status = e.target.dataset.status;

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
    // This will be implemented later
    console.log('Generate Excel functionality will be implemented later');
    console.log('Selected data:', Object.fromEntries(this.selectedContractors));
  }
}

// Initialize the print invoice modal
new PrintInvoiceModal();
