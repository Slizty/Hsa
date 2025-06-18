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
        fetch('/Hsa/contractors'),
        fetch('/Hsa/receipts'),
      ]);

      console.log('Contractors response status:', contractorsRes.status);
      console.log('Receipts response status:', receiptsRes.status);

      const contractorsData = await contractorsRes.json();
      const receiptsData = await receiptsRes.json();

      console.log('Contractors raw response:', contractorsData);
      console.log('Receipts raw response:', receiptsData);

      this.allContractors = contractorsData.data || [];
      this.allReceipts = receiptsData.data || [];
      console.log('Processed contractors:', this.allContractors);
      console.log('Processed receipts:', this.allReceipts);
    } catch (error) {
      console.error('Error loading data:', error);
      alert('Error loading data for print modal');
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
    this.renderContractorsList();
    document.getElementById('print-modal').style.display = 'block';
  }

  closeModal() {
    document.getElementById('print-modal').style.display = 'none';
    this.selectedContractors.clear();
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
              contractor.name
            }">
            <span class="contractor-name">${contractor.name}</span>
            <span class="contractor-dues">Dues: $${contractor.dues.toFixed(
              2
            )}</span>
          </label>
        </div>
        <div class="receipts-list" id="receipts-${
          contractor.name
        }" style="display: none;">
          ${contractorReceipts
            .map(
              (receipt) => `
            <label class="receipt-checkbox">
              <input type="checkbox" class="receipt-cb" 
                     data-contractor="${contractor.name}" 
                     data-receipt-id="${receipt._id}"
                     data-paid-amount="${receipt.paidAmount}"
                     data-total-amount="${receipt.totalAmount}">
              <span>Receipt ${receipt._id.slice(-6)} - Period: ${
                receipt.period
              } - Total: $${receipt.totalAmount.toFixed(
                2
              )} - Paid: $${receipt.paidAmount.toFixed(2)}</span>
            </label>
          `
            )
            .join('')}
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
        }
      });
    });
  }

  async generateExcel() {
    if (this.selectedContractors.size === 0) {
      alert('Please select at least one contractor and receipt');
      return;
    }

    try {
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

      if (response.ok) {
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

        this.closeModal();
        alert('Excel file generated successfully!');
      } else {
        throw new Error('Failed to generate Excel file');
      }
    } catch (error) {
      console.error('Error generating Excel:', error);
      alert('Error generating Excel file');
    }
  }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PrintModal();
});
