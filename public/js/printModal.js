class PrintModal {
  constructor() {
    this.selectedContractors = new Map(); // contractorName -> {contractor, selectedReceipts}
    this.allContractors = [];
    this.allReceipts = [];
    this.init();
  }

  async init() {
    await this.loadData();
    this.bindEvents();
  }

  async loadData() {
    try {
      // Load contractors and receipts
      const [contractorsRes, receiptsRes] = await Promise.all([
        fetch('/hsa/contractors'),
        fetch('/hsa/receipts'),
      ]);

      if (!contractorsRes.ok || !receiptsRes.ok) {
        throw new Error('Failed to load data');
      }

      const contractorsData = await contractorsRes.json();
      const receiptsData = await receiptsRes.json();

      this.allContractors = contractorsData.data || [];
      this.allReceipts = receiptsData.data || [];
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
      receipts: 0,
      totalAmount: 0,
    };

    this.selectedContractors.forEach((data) => {
      if (data.selectedReceipts.length > 0) {
        summary.contractors++;
        summary.receipts += data.selectedReceipts.length;
        summary.totalAmount += data.selectedReceipts.reduce(
          (sum, receipt) => sum + receipt.totalAmount,
          0
        );
      }
    });

    document.getElementById('total-contractors-selected').textContent =
      summary.contractors;
    document.getElementById('total-receipts-selected').textContent =
      summary.receipts;
    document.getElementById(
      'total-amount-selected'
    ).textContent = `₹${summary.totalAmount.toFixed(2)}`;

    const summaryElement = document.getElementById('print-summary');
    summaryElement.classList.toggle('hidden', summary.contractors === 0);
  }

  renderContractorsList() {
    const container = document.getElementById('contractors-selection');
    container.innerHTML = '';

    this.allContractors.forEach((contractor) => {
      const contractorDiv = document.createElement('div');
      contractorDiv.className = 'contractor-selection-item';

      const contractorReceipts = this.allReceipts.filter(
        (r) => r.contractorName === contractor.name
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
        <div class="receipts-list" id="receipts-${
          escapeHtml(contractor.name)
        }" style="display: none;">
          ${
            contractorReceipts.length > 0
              ? contractorReceipts
                  .map(
                    (receipt) => `
                <label class="receipt-checkbox">
                  <input type="checkbox" class="receipt-cb" 
                         data-contractor="${escapeHtml(contractor.name)}" 
                         data-receipt-id="${receipt._id}"
                         data-paid-amount="${receipt.paidAmount}"
                         data-total-amount="${receipt.totalAmount}">
                  <span>Receipt ${receipt._id.slice(-6)} - Period: ${
                      escapeHtml(receipt.period)
                    } - Total: ₹${receipt.totalAmount.toFixed(
                      2
                    )} - Paid: ₹${receipt.paidAmount.toFixed(2)}</span>
                </label>
              `
                  )
                  .join('')
              : '<p class="no-receipts">No receipts available</p>'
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
        const receiptsDiv = document.getElementById(
          `receipts-${contractorName}`
        );

        if (e.target.checked) {
          receiptsDiv.style.display = 'block';
          const contractor = this.allContractors.find(
            (c) => c.name === contractorName
          );
          this.selectedContractors.set(contractorName, {
            contractor: contractor,
            selectedReceipts: [],
          });
        } else {
          receiptsDiv.style.display = 'none';
          this.selectedContractors.delete(contractorName);
          // Uncheck all receipts for this contractor
          document
            .querySelectorAll(
              `.receipt-cb[data-contractor="${contractorName}"]`
            )
            .forEach((rcb) => (rcb.checked = false));
        }

        this.updateSummary();
      });
    });

    // Receipt checkbox events
    document.querySelectorAll('.receipt-cb').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const contractorName = e.target.dataset.contractor;
        const receiptId = e.target.dataset.receiptId;
        const paidAmount = parseFloat(e.target.dataset.paidAmount);
        const totalAmount = parseFloat(e.target.dataset.totalAmount);

        if (this.selectedContractors.has(contractorName)) {
          const contractorData = this.selectedContractors.get(contractorName);

          if (e.target.checked) {
            contractorData.selectedReceipts.push({
              id: receiptId,
              paidAmount: paidAmount,
              totalAmount: totalAmount,
            });
          } else {
            contractorData.selectedReceipts =
              contractorData.selectedReceipts.filter((r) => r.id !== receiptId);
          }

          this.updateSummary();
        }
      });
    });
  }

  async generateExcel() {
    if (this.selectedContractors.size === 0) {
      showNotification(
        'Please select at least one contractor and receipt',
        'warning'
      );
      return;
    }

    const hasReceipts = Array.from(this.selectedContractors.values()).some(
      (data) => data.selectedReceipts.length > 0
    );

    if (!hasReceipts) {
      showNotification('Please select at least one receipt', 'warning');
      return;
    }

    try {
      // Show loading state
      const generateBtn = document.getElementById('generate-excel-btn');
      const originalText = generateBtn.innerHTML;
      generateBtn.innerHTML =
        '<i class="fas fa-spinner fa-spin"></i> Generating...';
      generateBtn.disabled = true;

      // Prepare data for Excel generation
      const excelData = [];

      this.selectedContractors.forEach((data, contractorName) => {
        if (data.selectedReceipts.length === 0) return;

        const totalReceiptAmount = data.selectedReceipts.reduce(
          (sum, receipt) => sum + receipt.totalAmount,
          0
        );

        excelData.push({
          contractor: contractorName,
          dues: data.contractor.dues,
          receipt: totalReceiptAmount,
          paid: '', // Empty as requested
          newDues: '', // Empty as requested
          notes: '', // Empty as requested
        });
      });

      // Send data to backend for Excel generation
      const response = await fetch('/hsa/receipts/generate-excel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ data: excelData }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate Excel file');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contractors-report-${
        new Date().toISOString().split('T')[0]
      }.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      showNotification('Excel file generated successfully!', 'success');

      // Reset button state
      generateBtn.innerHTML = originalText;
      generateBtn.disabled = false;
    } catch (error) {
      console.error('Error generating Excel:', error);
      showNotification('Error generating Excel file', 'error');

      // Reset button state
      const generateBtn = document.getElementById('generate-excel-btn');
      generateBtn.innerHTML = originalText;
      generateBtn.disabled = false;
    }
  }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PrintModal();
});
