/* ═══════════════════════════════════════════════════════════════════════════
   PRESALES COPILOT - APPLICATION
   ═══════════════════════════════════════════════════════════════════════════ */

// ─── State Management ─────────────────────────────────────────────────────────
const state = {
  currentStep: 0,
  uploadedFile: null,
  fileContent: '',
  formData: {
    companyName: '',
    contactName: '',
    contactEmail: '',
    industry: '',
    companySize: '',
    users: '',
    budget: '',
    timeline: ''
  },
  generatedContent: '',
  isProcessing: false,
  agentOutputs: {
    requirements: null,
    architecture: null,
    estimation: null,  // This comes from your fine-tuned model
    pricing: null
  }
};

// ─── Configuration ────────────────────────────────────────────────────────────
const STEPS = [
  { id: 'basic', title: 'Basic Info', sub: 'Company & contact' },
  { id: 'requirements', title: 'Requirements', sub: 'Upload & describe' },
  { id: 'processing', title: 'AI Processing', sub: 'Agent analysis' },
  { id: 'review', title: 'Review & Edit', sub: 'Modify content' },
  { id: 'export', title: 'Export', sub: 'Download & save' }
];

const INDUSTRIES = [
  'Retail', 'Manufacturing', 'Financial Services', 'Healthcare',
  'Logistics', 'Technology', 'Government', 'Education', 'Real Estate', 'Energy'
];

const COMPANY_SIZES = ['1-50', '51-200', '201-500', '501-1000', '1001-5000', '5000+'];
const BUDGETS = ['<$50K', '$50K-$150K', '$150K-$500K', '$500K-$1M', '$1M+', 'TBD'];
const TIMELINES = ['1-2 months', '3 months', '3-6 months', '6-12 months', '12+ months', 'Flexible'];

// ─── Azure AI Foundry API Configuration ───────────────────────────────────────
// Configure your Azure OpenAI endpoints here
const AzureAIFoundry = {
  // Base endpoint for your Azure OpenAI resource
  // TODO: Replace with your Azure AI Foundry endpoint and API key
  baseEndpoint: 'https://YOUR-RESOURCE.cognitiveservices.azure.com',
  apiKey: '', // Add your API key here
  apiVersion: '2025-01-01-preview',
  
  // Deployment names - using your fine-tuned model
  deployments: {
    general: 'gpt-4-04-14',    // Your fine-tuned model for all tasks
    estimation: 'gpt-4-04-14'  // Same model for estimation
  },
  
  // Call a specific deployment
  async callAgent(deploymentName, systemPrompt, userMessage) {
    const url = `${this.baseEndpoint}/openai/deployments/${deploymentName}/chat/completions?api-version=${this.apiVersion}`;
    
    // If no API key, use mock mode
    if (!this.apiKey) {
      console.log(`[Mock Mode] Would call ${deploymentName} with:`, userMessage);
      return null; // Will trigger fallback to mock
    }
    
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': this.apiKey
        },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: typeof userMessage === 'string' ? userMessage : JSON.stringify(userMessage) }
          ],
          max_tokens: 4000,
          temperature: 0.7
        })
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[AzureAIFoundry] API Error ${response.status}:`, errorText);
        throw new Error(`API error: ${response.status} - ${errorText}`);
      }
      
      const result = await response.json();
      console.log(`[AzureAIFoundry] Success from ${deploymentName}:`, result);
      return result.choices[0].message.content;
    } catch (error) {
      console.error(`[AzureAIFoundry] Error calling ${deploymentName}:`, error);
      addChatMessage('system', '', `API call failed: ${error.message}. Using fallback.`);
      return null; // Will trigger fallback to mock
    }
  },
  
  // ESTIMATION AGENT - Uses your fine-tuned model
  async runEstimationAgent(architectureData) {
    const systemPrompt = `You are an expert software estimation agent. Analyze the architecture and requirements to provide accurate effort estimates in hours/days per module.`;
    
    const result = await this.callAgent(
      this.deployments.estimation, // Uses your fine-tuned model!
      systemPrompt,
      architectureData
    );
    
    return result; // Returns estimation from your fine-tuned model
  },
  
  async processRequirements(data) {
    console.log('[AzureAIFoundry] Processing requirements:', data);
    
    const systemPrompt = `You are a professional presales proposal generator. Generate a comprehensive, well-formatted proposal in HTML format.
Include these sections:
- Executive Summary
- Business Understanding  
- Requirements Analysis (reference the uploaded document if provided)
- Proposed Solution with Architecture
- Effort Estimation (use the provided estimation data)
- Investment Summary with pricing tiers
- Implementation Timeline
- Next Steps

Use proper HTML tags: <h2>, <h3>, <p>, <ul>, <li>, <table>, <strong>.
Be specific to the client's industry and requirements.`;

    const userMessage = `Generate a proposal for:
Company: ${data.companyName || 'Client'}
Industry: ${data.industry || 'Technology'}
Users: ${data.users || '100'}
Timeline: ${data.timeline || 'Flexible'}
Budget: ${data.budget || 'TBD'}

${data.fileContent ? `Requirements Document Content:\n${data.fileContent.substring(0, 2000)}` : ''}

${data.agentOutputs?.estimation ? `Estimation Data: ${JSON.stringify(data.agentOutputs.estimation)}` : ''}
${data.agentOutputs?.pricing ? `Pricing Data: ${JSON.stringify(data.agentOutputs.pricing)}` : ''}`;

    // Try real API first
    const result = await this.callAgent(this.deployments.general, systemPrompt, userMessage);
    
    if (result) {
      return result;
    }
    
    // Fallback to mock
    await this.simulateDelay(2000);
    return this.generateMockProposal(data);
  },
  
  async modifyContent(currentContent, instruction) {
    console.log('[AzureAIFoundry] Modifying content with instruction:', instruction);
    
    const result = await this.callAgent(
      this.deployments.general,
      'You are a document editor. Modify the provided content based on the user instruction. Return the full updated content in HTML format.',
      `Current content:\n${currentContent}\n\nInstruction: ${instruction}`
    );
    
    if (result) {
      return result;
    }
    
    // Fallback to mock
    await this.simulateDelay(1500);
    return `${currentContent}\n\n[Modified based on: "${instruction}"]\n\nAdditional content has been updated per your request.`;
  },
  
  simulateDelay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },
  
  generateMockProposal(data) {
    const { companyName, industry, users, timeline, budget, fileContent, agentOutputs } = data;
    const estimation = agentOutputs?.estimation || {};
    const pricing = agentOutputs?.pricing || {};
    
    return `
<h2>Executive Summary</h2>
<p>We are pleased to present this comprehensive solution proposal for <strong>${companyName || 'Your Company'}</strong>. Based on our analysis of your requirements${fileContent ? ' and the provided documentation' : ''}, we have designed a tailored digital transformation solution for the ${industry || 'enterprise'} sector.</p>

<h2>Business Understanding</h2>
<p>With approximately ${users || '100'} target users and a ${timeline || 'flexible'} timeline, your organization requires a scalable, modern platform that addresses current operational challenges while positioning for future growth.</p>

${fileContent && fileContent.length > 50 ? `
<h3>Requirements Analysis</h3>
<p>Based on the uploaded requirements document, we have identified the following key areas:</p>
<div style="background:rgba(91,156,246,0.1);border-left:3px solid var(--accent);padding:12px 16px;margin:12px 0;border-radius:0 8px 8px 0;font-size:13px;max-height:200px;overflow-y:auto;">
  <strong>Extracted from document:</strong><br>
  ${fileContent.substring(0, 500)}${fileContent.length > 500 ? '...' : ''}
</div>
<ul>
  <li>Core business process automation needs</li>
  <li>Integration requirements with existing systems</li>
  <li>User experience and accessibility considerations</li>
  <li>Data management and security requirements</li>
</ul>
` : ''}

<h2>Proposed Solution</h2>
<h3>Architecture Overview</h3>
<p>We recommend a cloud-native microservices architecture built on Microsoft Azure, ensuring:</p>
<ul>
  <li><strong>Scalability</strong> - Auto-scaling to handle varying workloads</li>
  <li><strong>Security</strong> - Enterprise-grade security with Azure Entra ID</li>
  <li><strong>Integration</strong> - Seamless connectivity via Azure API Management</li>
  <li><strong>AI Capabilities</strong> - Powered by Azure AI Services</li>
</ul>

<h3>Key Components</h3>
<ul>
  <li>Frontend: React-based responsive web application</li>
  <li>Backend: Azure Functions with Node.js/TypeScript</li>
  <li>Database: Azure SQL + Cosmos DB for hybrid data needs</li>
  <li>Authentication: Microsoft Entra ID (Azure AD)</li>
  <li>AI/ML: Azure OpenAI Service integration</li>
</ul>

<h2>Implementation Approach</h2>
<h3>Phase 1: Discovery & Design (Weeks 1-4)</h3>
<p>Detailed requirements gathering, architecture finalization, and UI/UX design.</p>

<h3>Phase 2: Core Development (Weeks 5-12)</h3>
<p>Iterative development of core modules with bi-weekly demos.</p>

<h3>Phase 3: Integration & Testing (Weeks 13-16)</h3>
<p>System integration, comprehensive testing, and UAT.</p>

<h3>Phase 4: Deployment & Training (Weeks 17-18)</h3>
<p>Production deployment, documentation, and user training.</p>

<h2>Effort Estimation</h2>
<p><strong>Total Estimated Effort:</strong> ${estimation.totalHours || 'N/A'} hours (${estimation.totalDays || 'N/A'} working days)</p>
${estimation.phases ? `
<table style="width:100%; border-collapse:collapse; margin:16px 0;">
  <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
    <td style="padding:8px 0;"><strong>Phase</strong></td>
    <td style="padding:8px 0; text-align:right;"><strong>Hours</strong></td>
  </tr>
  ${estimation.phases.map(p => `
  <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
    <td style="padding:8px 0;">${p.name}</td>
    <td style="padding:8px 0; text-align:right;">${p.hours}h</td>
  </tr>
  `).join('')}
</table>
` : ''}

<h2>Investment Summary</h2>
<table style="width:100%; border-collapse:collapse; margin:16px 0;">
  <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
    <td style="padding:8px 0;"><strong>Solution Package</strong></td>
    <td style="padding:8px 0; text-align:right;"><strong>Estimated Investment</strong></td>
  </tr>
  <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
    <td style="padding:8px 0;">MVP Package</td>
    <td style="padding:8px 0; text-align:right;">$${pricing.packages?.mvp?.toLocaleString() || '75,000'}</td>
  </tr>
  <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
    <td style="padding:8px 0;">Standard Package (Recommended)</td>
    <td style="padding:8px 0; text-align:right;">$${pricing.packages?.standard?.toLocaleString() || '150,000'}</td>
  </tr>
  <tr>
    <td style="padding:8px 0;">Enterprise Package</td>
    <td style="padding:8px 0; text-align:right;">$${pricing.packages?.enterprise?.toLocaleString() || '250,000'}</td>
  </tr>
</table>

<h2>Why Partner With Us</h2>
<ul>
  <li>Deep expertise in ${industry || 'enterprise'} solutions</li>
  <li>Microsoft Gold Partner with Azure specialization</li>
  <li>Proven delivery track record</li>
  <li>End-to-end support from design to go-live</li>
</ul>

<h2>Next Steps</h2>
<ol>
  <li>Schedule discovery workshop</li>
  <li>Finalize scope and timeline</li>
  <li>Begin Phase 1 engagement</li>
</ol>

<p><em>This proposal is valid for 30 days. We look forward to partnering with ${companyName || 'you'} on this initiative.</em></p>
    `.trim();
  }
};

// ─── DOM Helpers ──────────────────────────────────────────────────────────────
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

function showLoading() {
  $('#loadingBar').classList.add('active');
}

function hideLoading() {
  $('#loadingBar').classList.remove('active');
}

function setActivePill(agentId) {
  $$('.agent-pill').forEach(p => p.classList.remove('active'));
  if (agentId) {
    const pill = $(`#pill-${agentId}`);
    if (pill) pill.classList.add('active');
  }
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function renderNav() {
  const nav = $('#stepNav');
  nav.innerHTML = STEPS.map((s, i) => `
    <div class="step-item ${i === state.currentStep ? 'active' : ''} ${i < state.currentStep ? 'done' : ''}" 
         data-step="${i}">
      <div class="step-num">${i < state.currentStep ? '✓' : i + 1}</div>
      <div>
        <div class="step-title">${s.title}</div>
        <div class="step-sub">${s.sub}</div>
      </div>
    </div>
  `).join('');
  
  // Add click handlers for completed steps
  $$('.step-item').forEach(item => {
    item.addEventListener('click', () => {
      const stepIndex = parseInt(item.dataset.step);
      if (stepIndex < state.currentStep) {
        goToStep(stepIndex);
      }
    });
  });
}

function goToStep(n) {
  state.currentStep = n;
  renderNav();
  renderStep(n);
  window.scrollTo(0, 0);
}

function nextStep() {
  if (state.currentStep < STEPS.length - 1) {
    goToStep(state.currentStep + 1);
  }
}

function prevStep() {
  if (state.currentStep > 0) {
    goToStep(state.currentStep - 1);
  }
}

// ─── Step Renderers ───────────────────────────────────────────────────────────
function renderStep(stepIndex) {
  const renderers = {
    0: renderBasicInfo,
    1: renderRequirements,
    2: renderProcessing,
    3: renderReviewEdit,
    4: renderExport
  };
  
  (renderers[stepIndex] || (() => {}))();
}

function renderBasicInfo() {
  const f = state.formData;
  const content = $('#contentArea');
  
  content.innerHTML = `
    <div class="step-header">
      <div class="step-tag">Step 1 of 5 · Basic Info</div>
      <div class="step-title-lg">Tell us about the client</div>
      <div class="step-desc">Provide company information to personalize the presales proposal.</div>
    </div>
    
    <div class="field-group">
      <div class="field">
        <label>Company Name</label>
        <input type="text" id="f-company" value="${f.companyName}" placeholder="Acme Corp">
      </div>
      <div class="field">
        <label>Contact Name</label>
        <input type="text" id="f-contact" value="${f.contactName}" placeholder="Jane Smith">
      </div>
    </div>
    
    <div class="field-group">
      <div class="field">
        <label>Contact Email</label>
        <input type="email" id="f-email" value="${f.contactEmail}" placeholder="jane@acme.com">
      </div>
      <div class="field">
        <label>Industry</label>
        <select id="f-industry">
          <option value="">Select industry...</option>
          ${INDUSTRIES.map(i => `<option value="${i}" ${f.industry === i ? 'selected' : ''}>${i}</option>`).join('')}
        </select>
      </div>
    </div>
    
    <div class="field-group triple">
      <div class="field">
        <label>Company Size</label>
        <select id="f-size">
          <option value="">Select...</option>
          ${COMPANY_SIZES.map(s => `<option value="${s}" ${f.companySize === s ? 'selected' : ''}>${s} employees</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Target Users</label>
        <input type="number" id="f-users" value="${f.users}" placeholder="e.g. 80">
      </div>
      <div class="field">
        <label>Budget (USD)</label>
        <select id="f-budget">
          <option value="">Select...</option>
          ${BUDGETS.map(b => `<option value="${b}" ${f.budget === b ? 'selected' : ''}>${b}</option>`).join('')}
        </select>
      </div>
    </div>
    
    <div class="field-group single">
      <div class="field">
        <label>Desired Timeline</label>
        <select id="f-timeline">
          <option value="">Select...</option>
          ${TIMELINES.map(t => `<option value="${t}" ${f.timeline === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
    </div>
    
    <div class="btn-row">
      <button class="btn btn-primary" id="btnNext">Continue →</button>
    </div>
  `;
  
  $('#btnNext').addEventListener('click', () => {
    saveBasicInfo();
    nextStep();
  });
}

function saveBasicInfo() {
  state.formData.companyName = $('#f-company').value;
  state.formData.contactName = $('#f-contact').value;
  state.formData.contactEmail = $('#f-email').value;
  state.formData.industry = $('#f-industry').value;
  state.formData.companySize = $('#f-size').value;
  state.formData.users = $('#f-users').value;
  state.formData.budget = $('#f-budget').value;
  state.formData.timeline = $('#f-timeline').value;
}

function renderRequirements() {
  const content = $('#contentArea');
  
  content.innerHTML = `
    <div class="step-header">
      <div class="step-tag">Step 2 of 5 · Requirements</div>
      <div class="step-title-lg">Upload requirements document</div>
      <div class="step-desc">Upload a PDF or Word document containing the client's requirements, or describe them below.</div>
    </div>
    
    <div class="file-upload-zone ${state.uploadedFile ? 'has-file' : ''}" id="dropZone">
      <input type="file" class="file-upload-input" id="fileInput" accept=".pdf,.doc,.docx,.txt">
      <div class="file-upload-icon">${state.uploadedFile ? '✓' : '📄'}</div>
      <div class="file-upload-text">${state.uploadedFile ? 'File uploaded successfully' : 'Drag & drop your file here'}</div>
      <div class="file-upload-hint">${state.uploadedFile ? 'Click to replace' : 'or click to browse · PDF, Word, TXT'}</div>
      ${state.uploadedFile ? `
        <div class="file-info">
          <div class="file-info-icon">📎</div>
          <div class="file-info-details">
            <div class="file-info-name">${state.uploadedFile.name}</div>
            <div class="file-info-size">${formatFileSize(state.uploadedFile.size)}</div>
          </div>
          <button class="file-remove" id="removeFile">✕</button>
        </div>
      ` : ''}
    </div>
    
    <div class="field-group single">
      <div class="field">
        <label>Additional Notes / Context (Optional)</label>
        <textarea id="f-notes" placeholder="Describe any additional requirements, constraints, or context that should be considered...">${state.formData.notes || ''}</textarea>
      </div>
    </div>
    
    <div class="btn-row">
      <button class="btn btn-ghost" id="btnBack">← Back</button>
      <button class="btn btn-primary" id="btnSubmit">Submit & Process →</button>
    </div>
  `;
  
  setupFileUpload();
  
  $('#btnBack').addEventListener('click', prevStep);
  $('#btnSubmit').addEventListener('click', async () => {
    state.formData.notes = $('#f-notes').value;
    nextStep();
    await processWithAI();
  });
  
  if (state.uploadedFile) {
    $('#removeFile').addEventListener('click', (e) => {
      e.stopPropagation();
      state.uploadedFile = null;
      state.fileContent = '';
      renderRequirements();
    });
  }
}

function setupFileUpload() {
  const dropZone = $('#dropZone');
  const fileInput = $('#fileInput');
  
  dropZone.addEventListener('click', () => fileInput.click());
  
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });
  
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  });
  
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFileUpload(e.target.files[0]);
    }
  });
}

async function handleFileUpload(file) {
  const validTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ];
  
  if (!validTypes.includes(file.type) && !file.name.match(/\.(pdf|doc|docx|txt)$/i)) {
    addChatMessage('system', '', 'Please upload a PDF, Word, or TXT file.');
    return;
  }
  
  state.uploadedFile = file;
  addChatMessage('ai', 'Copilot', `Processing "${file.name}"...`);
  
  try {
    // Extract text based on file type
    if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
      // TXT files - read directly
      const reader = new FileReader();
      reader.onload = (e) => {
        state.fileContent = e.target.result;
        addChatMessage('ai', 'Copilot', `Text file loaded: ${state.fileContent.length} characters extracted.`);
      };
      reader.readAsText(file);
    } else if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
      // PDF files - extract text using pdf.js
      state.fileContent = await extractTextFromPDF(file);
      addChatMessage('ai', 'Copilot', `PDF processed: ${state.fileContent.length} characters extracted.`);
    } else {
      // Word files - for demo, note that it needs backend processing
      state.fileContent = `[Word document uploaded: ${file.name}. For full text extraction, backend processing required.]`;
      addChatMessage('ai', 'Copilot', `Word file noted. For demo, please use PDF or TXT for full text extraction.`);
    }
  } catch (error) {
    console.error('Error extracting file content:', error);
    state.fileContent = `[Error extracting content from: ${file.name}]`;
    addChatMessage('system', '', 'Error processing file. Content may not be fully extracted.');
  }
  
  renderRequirements();
}

// Extract text from PDF using pdf.js
async function extractTextFromPDF(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = async (e) => {
      try {
        const typedArray = new Uint8Array(e.target.result);
        const pdf = await pdfjsLib.getDocument(typedArray).promise;
        
        let fullText = '';
        
        // Extract text from each page
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map(item => item.str).join(' ');
          fullText += pageText + '\n\n';
        }
        
        resolve(fullText.trim());
      } catch (error) {
        reject(error);
      }
    };
    
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

async function renderProcessing() {
  const content = $('#contentArea');
  
  content.innerHTML = `
    <div class="step-header">
      <div class="step-tag">Step 3 of 5 · AI Processing</div>
      <div class="step-title-lg">Analyzing requirements...</div>
      <div class="step-desc">Our AI agents are processing your inputs to generate the proposal.</div>
    </div>
    
    <div id="processingStages"></div>
  `;
}

async function processWithAI() {
  state.isProcessing = true;
  showLoading();
  
  // Store intermediate agent outputs
  const agentOutputs = {
    requirements: null,
    architecture: null,
    estimation: null,
    pricing: null
  };
  
  const stages = [
    { 
      id: 'req', 
      name: 'Requirement Analyzer', 
      desc: 'Parsing and structuring requirements...',
      deployment: 'general',
      run: async (data) => {
        // Parse requirements into structured format
        return { 
          ...data, 
          parsed: true,
          modules: ['Core Platform', 'Integration Layer', 'Analytics Dashboard'],
          complexity: data.users > 500 ? 'High' : data.users > 100 ? 'Medium' : 'Low'
        };
      }
    },
    { 
      id: 'arch', 
      name: 'Architect Agent', 
      desc: 'Designing solution architecture...',
      deployment: 'general',
      run: async (data) => {
        return {
          pattern: 'Microservices',
          cloud: 'Azure',
          components: ['API Gateway', 'Azure Functions', 'Cosmos DB', 'Azure AD'],
          layers: 4
        };
      }
    },
    { 
      id: 'est', 
      name: 'Estimation Agent', 
      desc: 'Using fine-tuned model for estimation...',
      deployment: 'estimation', // YOUR FINE-TUNED MODEL
      run: async (data) => {
        // Prepare clean data for API (no circular refs)
        const apiInput = {
          requirements: {
            company: state.formData.companyName,
            industry: state.formData.industry,
            users: state.formData.users,
            timeline: state.formData.timeline,
            budget: state.formData.budget,
            documentContent: state.fileContent?.substring(0, 2000) || ''
          },
          architecture: agentOutputs.architecture
        };
        
        // Call your fine-tuned estimation model
        const estimationResult = await AzureAIFoundry.runEstimationAgent(apiInput);
        
        if (estimationResult) {
          try {
            return JSON.parse(estimationResult);
          } catch {
            // Model outputs values in DAYS - parse accordingly
            let totalDays = null;
            
            console.log('[Estimation] Raw response from model:', estimationResult.substring(0, 500));
            
            // Pattern 1: "= XXX days" (e.g., "= 186 days")
            const equalsDaysMatch = estimationResult.match(/=\s*(\d+\.?\d*)\s*days/i);
            if (equalsDaysMatch) {
              totalDays = parseFloat(equalsDaysMatch[1]);
              console.log('[Estimation] Found "= X days" pattern:', totalDays);
            }
            
            // Pattern 2: "Total Estimate: XXX" or "Total: XXX days"
            if (!totalDays) {
              const totalEstMatch = estimationResult.match(/total\s*estimate[:\s]+(\d+\.?\d*)/i);
              if (totalEstMatch) {
                totalDays = parseFloat(totalEstMatch[1]);
                console.log('[Estimation] Found "Total Estimate" pattern:', totalDays);
              }
            }
            
            // Pattern 3: "XXX days" where XXX is a larger number (> 50, likely the total)
            if (!totalDays) {
              const daysMatches = estimationResult.match(/(\d+\.?\d*)\s*days/gi);
              if (daysMatches) {
                const dayValues = daysMatches.map(m => {
                  const num = m.match(/(\d+\.?\d*)/);
                  return num ? parseFloat(num[1]) : 0;
                }).filter(n => n > 30); // Filter for totals (> 30 days)
                
                if (dayValues.length > 0) {
                  totalDays = Math.max(...dayValues);
                  console.log('[Estimation] Found largest "X days" value:', totalDays);
                }
              }
            }
            
            // Pattern 4: "TOTAL | XX" in table format (value is in DAYS)
            if (!totalDays) {
              const totalTableMatch = estimationResult.match(/\*?\*?TOTAL\*?\*?\s*[|:]\s*(\d+\.?\d*)/i);
              if (totalTableMatch) {
                totalDays = parseFloat(totalTableMatch[1]);
                console.log('[Estimation] Found TOTAL table pattern (days):', totalDays);
              }
            }
            
            // Pattern 5: Look for the largest reasonable number (assume it's days)
            if (!totalDays) {
              const allNumbers = estimationResult.match(/\d+\.?\d*/g);
              if (allNumbers) {
                const numbers = allNumbers.map(n => parseFloat(n)).filter(n => n >= 30 && n <= 500);
                if (numbers.length > 0) {
                  totalDays = Math.max(...numbers);
                  console.log('[Estimation] Found largest number (assuming days):', totalDays);
                }
              }
            }
            
            // Default if nothing found
            if (!totalDays) {
              totalDays = 90;
              console.log('[Estimation] Using default: 90 days');
            }
            
            // Calculate hours from days (8 hours per day)
            const totalHours = Math.round(totalDays * 8);
            
            console.log('[Estimation] FINAL VALUES:', { totalDays, totalHours });
            
            return { 
              totalHours: totalHours,
              totalDays: totalDays,
              raw: estimationResult
            };
          }
        }
        
        // Fallback mock estimation
        const baseHours = (parseInt(state.formData.users) || 100) * 2;
        return {
          totalHours: baseHours,
          totalDays: Math.ceil(baseHours / 8),
          phases: [
            { name: 'Discovery', hours: Math.ceil(baseHours * 0.15) },
            { name: 'Development', hours: Math.ceil(baseHours * 0.55) },
            { name: 'Testing', hours: Math.ceil(baseHours * 0.20) },
            { name: 'Deployment', hours: Math.ceil(baseHours * 0.10) }
          ]
        };
      }
    },
    { 
      id: 'price', 
      name: 'Pricing Agent', 
      desc: 'Generating pricing options...',
      deployment: 'general',
      run: async (data) => {
        // Use days from estimation, convert to hours if needed
        const days = agentOutputs.estimation?.totalDays || 90;
        const hours = agentOutputs.estimation?.totalHours || (days * 8);
        const dailyRate = 760; // $/day (approx $95/hour * 8)
        const basePrice = days * dailyRate;
        
        console.log('[Pricing] Calculating based on:', { days, hours, dailyRate });
        
        return {
          basePrice: Math.round(basePrice),
          totalDays: days,
          totalHours: hours,
          packages: {
            mvp: Math.round(basePrice * 0.6),
            standard: Math.round(basePrice),
            enterprise: Math.round(basePrice * 1.5)
          }
        };
      }
    },
    { 
      id: 'proposal', 
      name: 'Proposal Generator', 
      desc: 'Creating proposal document...',
      deployment: 'general',
      run: async (data) => {
        // This generates the final HTML proposal
        return null; // Handled separately below
      }
    }
  ];
  
  const stagesContainer = $('#processingStages');
  
  for (let i = 0; i < stages.length; i++) {
    const stage = stages[i];
    setActivePill(stage.id);
    
    // Add current stage
    const stageEl = document.createElement('div');
    stageEl.className = 'agent-thinking';
    stageEl.id = `stage-${stage.id}`;
    stageEl.innerHTML = `
      <div class="agent-spinner"></div>
      <div>
        <strong>${stage.name}</strong>
        <div style="font-size:12px;margin-top:4px">${stage.desc}</div>
        ${stage.deployment === 'estimation' ? '<div style="font-size:10px;margin-top:2px;color:var(--teal);font-family:var(--mono)">Using fine-tuned model</div>' : ''}
      </div>
    `;
    stagesContainer.appendChild(stageEl);
    
    // Run the actual agent
      try {
        const result = await stage.run({
          companyName: state.formData.companyName,
          contactName: state.formData.contactName,
          industry: state.formData.industry,
          companySize: state.formData.companySize,
          users: state.formData.users,
          budget: state.formData.budget,
          timeline: state.formData.timeline,
          fileContent: state.fileContent
        });
      
      // Store output for next agent
      if (stage.id === 'req') agentOutputs.requirements = result;
      if (stage.id === 'arch') agentOutputs.architecture = result;
      if (stage.id === 'est') agentOutputs.estimation = result;
      if (stage.id === 'price') agentOutputs.pricing = result;
      
      // Small delay for UX
      await AzureAIFoundry.simulateDelay(600 + Math.random() * 400);
      
    } catch (error) {
      console.error(`Error in ${stage.name}:`, error);
    }
    
    // Mark as complete
    stageEl.innerHTML = `
      <div style="color:var(--green);font-size:18px">✓</div>
      <div>
        <strong style="color:var(--green)">${stage.name}</strong>
        <div style="font-size:12px;margin-top:4px;color:var(--muted)">Complete</div>
        ${stage.id === 'est' && agentOutputs.estimation ? `<div style="font-size:11px;margin-top:2px;color:var(--amber);font-family:var(--mono)">${agentOutputs.estimation.totalDays || 'N/A'} days estimated</div>` : ''}
      </div>
    `;
    stageEl.style.borderColor = 'var(--green)';
    stageEl.style.background = 'rgba(52,211,153,0.05)';
    
    addChatMessage('ai', stage.name, `${stage.name} completed.${stage.id === 'est' && agentOutputs.estimation ? ` Estimated ${agentOutputs.estimation.totalDays} days (${agentOutputs.estimation.totalHours} hours).` : ''}`);
  }
  
  // Generate the final proposal with all agent outputs
  try {
    // Create clean data object (no circular refs)
    const proposalInput = {
      companyName: state.formData.companyName,
      contactName: state.formData.contactName,
      industry: state.formData.industry,
      companySize: state.formData.companySize,
      users: state.formData.users,
      budget: state.formData.budget,
      timeline: state.formData.timeline,
      fileContent: state.fileContent?.substring(0, 3000) || '',
      agentOutputs: {
        requirements: agentOutputs.requirements,
        architecture: agentOutputs.architecture,
        estimation: agentOutputs.estimation,
        pricing: agentOutputs.pricing
      }
    };
    
    const proposalResult = await AzureAIFoundry.processRequirements(proposalInput);
    
    // Ensure we have content
    if (proposalResult && proposalResult.length > 0) {
      state.generatedContent = proposalResult;
      console.log('[Presales] Proposal from API, length:', proposalResult.length);
    } else {
      // Use mock if API returned empty
      state.generatedContent = AzureAIFoundry.generateMockProposal(proposalInput);
      console.log('[Presales] Using mock proposal');
    }
    
    // Store agent outputs in state for reference
    state.agentOutputs = agentOutputs;
    
    addChatMessage('ai', 'Copilot', `Proposal generated! Estimation: ${agentOutputs.estimation?.totalHours || 'N/A'} hours, Price: $${agentOutputs.pricing?.basePrice?.toLocaleString() || 'N/A'}`);
  } catch (error) {
    console.error('Error generating proposal:', error);
    addChatMessage('system', '', 'Error generating proposal. Please try again.');
  }
  
  hideLoading();
  setActivePill(null);
  state.isProcessing = false;
  
  // Move to review step
  console.log('[Presales] Processing complete, moving to review step...');
  console.log('[Presales] Generated content length:', state.generatedContent?.length || 0);
  
  await AzureAIFoundry.simulateDelay(300);
  
  // Force navigation to step 4 (Review)
  state.currentStep = 3;
  renderNav();
  renderReviewEdit();
  
  console.log('[Presales] Now on step:', state.currentStep);
}

function renderReviewEdit() {
  const content = $('#contentArea');
  const estimation = state.agentOutputs?.estimation || {};
  const pricing = state.agentOutputs?.pricing || {};
  
  content.innerHTML = `
    <div class="step-header">
      <div class="step-tag">Step 4 of 5 · Review & Edit</div>
      <div class="step-title-lg">Review generated proposal</div>
      <div class="step-desc">Edit the content directly or use the Copilot chat to request modifications.</div>
    </div>
    
    <!-- Summary Stats -->
    <div class="stats-grid" style="margin-bottom:20px">
      <div class="stat-card">
        <div class="stat-label">Estimated Effort</div>
        <div class="stat-value teal">${estimation.totalDays || 'N/A'}</div>
        <div class="stat-sub">days (${estimation.totalHours || 'N/A'} hours)</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Base Price</div>
        <div class="stat-value green">$${pricing.basePrice?.toLocaleString() || 'N/A'}</div>
        <div class="stat-sub">at $760/day</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Client</div>
        <div style="font-size:16px;font-weight:500;margin-top:8px">${state.formData.companyName || 'N/A'}</div>
        <div class="stat-sub">${state.formData.industry || 'N/A'}</div>
      </div>
    </div>
    
    <div class="ai-card">
      <div class="ai-card-header">
        <div class="ai-badge">
          <div class="ai-dot"></div>
          Generated Proposal
        </div>
        <div style="font-size:11px;color:var(--muted);font-family:var(--mono)">
          ${state.formData.companyName || 'Client'} · ${new Date().toLocaleDateString()}
        </div>
      </div>
      <div class="ai-card-body">
        <div class="editable-content" id="editableContent" contenteditable="true">
          ${state.generatedContent}
        </div>
      </div>
    </div>
    
    <div class="btn-row">
      <button class="btn btn-ghost" id="btnBack">← Back to Requirements</button>
      <button class="btn btn-ghost" id="btnRegenerate">🔄 Regenerate</button>
      <button class="btn btn-approve" id="btnFinalize">Finalize & Export →</button>
    </div>
  `;
  
  // Save edits on blur
  $('#editableContent').addEventListener('blur', () => {
    state.generatedContent = $('#editableContent').innerHTML;
  });
  
  $('#btnBack').addEventListener('click', () => goToStep(1));
  
  $('#btnRegenerate').addEventListener('click', async () => {
    goToStep(2);
    await processWithAI();
  });
  
  $('#btnFinalize').addEventListener('click', () => {
    state.generatedContent = $('#editableContent').innerHTML;
    nextStep();
  });
  
  addChatMessage('ai', 'Copilot', 'You can edit the proposal directly above, or tell me what changes you\'d like to make.');
}

function renderExport() {
  const content = $('#contentArea');
  
  content.innerHTML = `
    <div class="completion-card">
      <div class="completion-icon">✓</div>
      <div class="step-title-lg" style="margin-bottom:8px">Proposal Ready</div>
      <div class="step-desc">Your proposal for <strong>${state.formData.companyName || 'the client'}</strong> is ready to download.</div>
      
      <div class="stats-grid" style="margin-top:24px;max-width:500px;margin-left:auto;margin-right:auto">
        <div class="stat-card">
          <div class="stat-label">Company</div>
          <div style="font-size:14px;font-weight:500">${state.formData.companyName || 'N/A'}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Industry</div>
          <div style="font-size:14px;font-weight:500">${state.formData.industry || 'N/A'}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Timeline</div>
          <div style="font-size:14px;font-weight:500">${state.formData.timeline || 'N/A'}</div>
        </div>
      </div>
      
      <div class="export-grid" style="max-width:400px;margin:24px auto 0">
        <button class="export-btn" id="downloadPDF">
          <div class="export-icon">📄</div>
          <div style="font-weight:500">Download PDF</div>
          <div style="font-size:11px;color:var(--muted)">Formatted proposal</div>
        </button>
        <button class="export-btn" id="downloadHTML">
          <div class="export-icon">📝</div>
          <div style="font-weight:500">Download HTML</div>
          <div style="font-size:11px;color:var(--muted)">Editable format</div>
        </button>
      </div>
      
      <div class="btn-row" style="justify-content:center;margin-top:32px">
        <button class="btn btn-ghost" id="btnEdit">← Edit Proposal</button>
        <button class="btn btn-primary" id="btnNewProposal">Start New Proposal</button>
      </div>
    </div>
  `;
  
  $('#downloadPDF').addEventListener('click', downloadAsPDF);
  $('#downloadHTML').addEventListener('click', downloadAsHTML);
  $('#btnEdit').addEventListener('click', () => goToStep(3));
  $('#btnNewProposal').addEventListener('click', resetAndStart);
  
  addChatMessage('system', '', 'Proposal finalized and ready for export.');
}

// ─── Download Functions ───────────────────────────────────────────────────────
function downloadAsPDF() {
  addChatMessage('ai', 'Copilot', 'Generating PDF, please wait...');
  
  // Create a temporary container with the proposal content
  const container = document.createElement('div');
  container.innerHTML = generatePrintableHTML();
  
  // Extract just the body content
  const bodyContent = container.querySelector('body');
  if (!bodyContent) {
    // Fallback: use the content directly
    container.innerHTML = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; color: #1a1a1a; line-height: 1.7;">
        <div style="text-align: center; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 2px solid #2563eb;">
          <h1 style="font-size: 24px; margin-bottom: 8px;">Solution Proposal</h1>
          <p style="color: #6b7280; font-size: 14px;">Prepared for: ${state.formData.companyName || 'Client'}</p>
          <p style="color: #6b7280; font-size: 14px;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        ${state.generatedContent}
      </div>
    `;
  }
  
  // Configure html2pdf options
  const options = {
    margin: [15, 15, 15, 15],
    filename: `Proposal_${state.formData.companyName || 'Client'}_${new Date().toISOString().split('T')[0]}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { 
      scale: 2,
      useCORS: true,
      letterRendering: true
    },
    jsPDF: { 
      unit: 'mm', 
      format: 'a4', 
      orientation: 'portrait' 
    },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
  };
  
  // Generate and download PDF
  html2pdf()
    .set(options)
    .from(container)
    .save()
    .then(() => {
      addChatMessage('ai', 'Copilot', 'PDF downloaded successfully!');
    })
    .catch((error) => {
      console.error('PDF generation error:', error);
      addChatMessage('system', '', 'Error generating PDF. Trying print method...');
      // Fallback to print method
      downloadAsPDFFallback();
    });
}

function downloadAsPDFFallback() {
  const printContent = generatePrintableHTML();
  const printWindow = window.open('', '_blank');
  printWindow.document.write(printContent);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => printWindow.print(), 500);
}

function downloadAsHTML() {
  const htmlContent = generatePrintableHTML();
  const blob = new Blob([htmlContent], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Proposal_${state.formData.companyName || 'Client'}_${new Date().toISOString().split('T')[0]}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  addChatMessage('ai', 'Copilot', 'HTML file downloaded successfully.');
}

function generatePrintableHTML() {
  const estimation = state.agentOutputs?.estimation || {};
  const pricing = state.agentOutputs?.pricing || {};
  
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Proposal - ${state.formData.companyName || 'Client'}</title>
  <style>
    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
      line-height: 1.7;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px;
      color: #1a1a1a;
      background: #fff;
    }
    h1 { font-size: 26px; margin-bottom: 8px; color: #111; }
    h2 { font-size: 18px; margin-top: 28px; color: #2563eb; border-bottom: 2px solid #e5e7eb; padding-bottom: 8px; }
    h3 { font-size: 15px; margin-top: 18px; color: #374151; font-weight: 600; }
    p { margin-bottom: 12px; color: #4b5563; }
    ul, ol { padding-left: 24px; margin-bottom: 16px; color: #4b5563; }
    li { margin-bottom: 6px; }
    strong { color: #111; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
    th { 
      background: #f3f4f6; 
      padding: 10px 12px; 
      text-align: left; 
      font-weight: 600;
      border-bottom: 2px solid #e5e7eb;
      color: #374151;
    }
    td { 
      padding: 10px 12px; 
      border-bottom: 1px solid #e5e7eb; 
      color: #4b5563;
    }
    tr:last-child td { font-weight: 600; background: #f9fafb; }
    .header { 
      text-align: center; 
      margin-bottom: 32px; 
      padding-bottom: 24px; 
      border-bottom: 3px solid #2563eb; 
    }
    .meta { color: #6b7280; font-size: 14px; margin-top: 4px; }
    .summary-box {
      display: flex;
      justify-content: space-around;
      background: #f8fafc;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 20px;
      margin: 24px 0;
    }
    .summary-item { text-align: center; }
    .summary-label { font-size: 11px; text-transform: uppercase; color: #6b7280; letter-spacing: 0.5px; }
    .summary-value { font-size: 24px; font-weight: 600; color: #2563eb; margin-top: 4px; }
    .summary-sub { font-size: 12px; color: #9ca3af; }
    @media print {
      body { margin: 0; padding: 20px; }
      .summary-box { break-inside: avoid; }
      table { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>Solution Proposal</h1>
    <div class="meta">Prepared for: <strong>${state.formData.companyName || 'Client'}</strong></div>
    <div class="meta">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
  </div>
  
  <div class="summary-box">
    <div class="summary-item">
      <div class="summary-label">Estimated Effort</div>
      <div class="summary-value">${estimation.totalDays || 'N/A'}</div>
      <div class="summary-sub">days</div>
    </div>
    <div class="summary-item">
      <div class="summary-label">Investment</div>
      <div class="summary-value">$${pricing.basePrice?.toLocaleString() || 'N/A'}</div>
      <div class="summary-sub">base price</div>
    </div>
    <div class="summary-item">
      <div class="summary-label">Timeline</div>
      <div class="summary-value">${state.formData.timeline || 'TBD'}</div>
      <div class="summary-sub">target</div>
    </div>
  </div>
  
  ${state.generatedContent}
  
  <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px;">
    Generated by Presales Copilot · ${new Date().toLocaleDateString()}
  </div>
</body>
</html>
  `;
}

function resetAndStart() {
  state.currentStep = 0;
  state.uploadedFile = null;
  state.fileContent = '';
  state.formData = {
    companyName: '', contactName: '', contactEmail: '',
    industry: '', companySize: '', users: '', budget: '', timeline: ''
  };
  state.generatedContent = '';
  state.agentOutputs = {
    requirements: null,
    architecture: null,
    estimation: null,
    pricing: null
  };
  
  // Clear chat
  $('#chatMessages').innerHTML = '';
  
  goToStep(0);
  addChatMessage('ai', 'Copilot', 'Welcome! Let\'s create a new proposal. Fill in the basic info to get started.');
}

// ─── Update Functions ─────────────────────────────────────────────────────────
function updateEstimationFromContent(content) {
  // Try to extract total days from modified content
  let newTotalDays = null;
  
  console.log('[Update] Searching for TOTAL in modified content...');
  
  // Pattern 1: Look for TOTAL row - the last <td> with a number after TOTAL
  // Matches: <td>TOTAL</td><td>...</td><td>70</td> or similar
  const totalRowMatches = content.match(/<tr[^>]*>[\s\S]*?TOTAL[\s\S]*?<\/tr>/gi);
  if (totalRowMatches) {
    // Get the last TOTAL row
    const totalRow = totalRowMatches[totalRowMatches.length - 1];
    // Find all numbers in that row
    const numbersInRow = totalRow.match(/>(\d+\.?\d*)</g);
    if (numbersInRow) {
      // Get the last number (usually the total value)
      const lastNumber = numbersInRow[numbersInRow.length - 1];
      const numMatch = lastNumber.match(/(\d+\.?\d*)/);
      if (numMatch) {
        newTotalDays = parseFloat(numMatch[1]);
        console.log('[Update] Found TOTAL row, last number:', newTotalDays);
      }
    }
  }
  
  // Pattern 2: "TOTAL | XX" or "TOTAL: XX" (markdown/text format)
  if (!newTotalDays) {
    const totalPipeMatch = content.match(/\*?\*?TOTAL\*?\*?\s*\|?\s*[:\s]*\|?\s*(\d+\.?\d*)/i);
    if (totalPipeMatch) {
      newTotalDays = parseFloat(totalPipeMatch[1]);
      console.log('[Update] Found TOTAL pipe format:', newTotalDays);
    }
  }
  
  // Pattern 3: "Grand Total: XXX days" or "Total: XXX days"
  if (!newTotalDays) {
    const grandTotalMatch = content.match(/(?:grand\s*)?total[:\s]+(\d+\.?\d*)\s*days/i);
    if (grandTotalMatch) {
      newTotalDays = parseFloat(grandTotalMatch[1]);
      console.log('[Update] Found "Total X days":', newTotalDays);
    }
  }
  
  // Pattern 4: "= XXX days" (equation format)
  if (!newTotalDays) {
    const equalsDaysMatch = content.match(/=\s*(\d+\.?\d*)\s*days/i);
    if (equalsDaysMatch) {
      newTotalDays = parseFloat(equalsDaysMatch[1]);
      console.log('[Update] Found "= X days":', newTotalDays);
    }
  }
  
  // Pattern 5: Look for the word "total" followed by a number > 30 anywhere
  if (!newTotalDays) {
    const allTotalMatches = content.match(/total[\s\S]{0,20}?(\d+\.?\d*)/gi);
    if (allTotalMatches) {
      for (const match of allTotalMatches) {
        const num = match.match(/(\d+\.?\d*)/);
        if (num) {
          const val = parseFloat(num[1]);
          if (val >= 30 && val <= 500) {
            newTotalDays = val;
            console.log('[Update] Found total with nearby number:', newTotalDays);
            break;
          }
        }
      }
    }
  }
  
  // Pattern 6: If still not found, look for any large number (>50) near the word "total"
  if (!newTotalDays) {
    // Find all occurrences of numbers near "total" 
    const totalSection = content.match(/total[\s\S]{0,100}/gi);
    if (totalSection) {
      for (const section of totalSection) {
        const nums = section.match(/\d+/g);
        if (nums) {
          for (const n of nums) {
            const val = parseInt(n);
            if (val >= 50 && val <= 500) {
              newTotalDays = val;
              console.log('[Update] Found number near total:', newTotalDays);
              break;
            }
          }
          if (newTotalDays) break;
        }
      }
    }
  }
  
  console.log('[Update] Final extracted value:', newTotalDays);
  
  // Validate: only update if value is reasonable (between 20 and 500 days)
  if (newTotalDays && newTotalDays >= 20 && newTotalDays <= 500) {
    const newTotalHours = Math.round(newTotalDays * 8);
    
    // Update estimation
    if (!state.agentOutputs) state.agentOutputs = {};
    if (!state.agentOutputs.estimation) state.agentOutputs.estimation = {};
    
    state.agentOutputs.estimation.totalDays = newTotalDays;
    state.agentOutputs.estimation.totalHours = newTotalHours;
    
    // Recalculate pricing
    const dailyRate = 760;
    const newBasePrice = Math.round(newTotalDays * dailyRate);
    
    if (!state.agentOutputs.pricing) state.agentOutputs.pricing = {};
    state.agentOutputs.pricing.basePrice = newBasePrice;
    state.agentOutputs.pricing.totalDays = newTotalDays;
    state.agentOutputs.pricing.packages = {
      mvp: Math.round(newBasePrice * 0.6),
      standard: newBasePrice,
      enterprise: Math.round(newBasePrice * 1.5)
    };
    
    console.log('[Update] FINAL updated estimation:', { totalDays: newTotalDays, totalHours: newTotalHours, basePrice: newBasePrice });
  } else {
    console.log('[Update] No valid total found or value out of range:', newTotalDays);
  }
}

function updateSummaryCards() {
  const estimation = state.agentOutputs?.estimation || {};
  const pricing = state.agentOutputs?.pricing || {};
  
  // Find and update the stats grid
  const statsGrid = document.querySelector('.stats-grid');
  if (statsGrid) {
    statsGrid.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Estimated Effort</div>
        <div class="stat-value teal">${estimation.totalDays || 'N/A'}</div>
        <div class="stat-sub">days (${estimation.totalHours || 'N/A'} hours)</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Base Price</div>
        <div class="stat-value green">$${pricing.basePrice?.toLocaleString() || 'N/A'}</div>
        <div class="stat-sub">at $760/day</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Client</div>
        <div style="font-size:16px;font-weight:500;margin-top:8px">${state.formData.companyName || 'N/A'}</div>
        <div class="stat-sub">${state.formData.industry || 'N/A'}</div>
      </div>
    `;
    console.log('[Update] Summary cards updated');
  }
}

// ─── Chat Functions ───────────────────────────────────────────────────────────
function addChatMessage(type, name, text) {
  const msgs = $('#chatMessages');
  const div = document.createElement('div');
  div.className = `chat-msg ${type}`;
  
  if (type === 'system') {
    div.textContent = text;
  } else if (type === 'ai') {
    div.innerHTML = `<div class="ai-name">${name}</div>${text}`;
  } else {
    div.textContent = text;
  }
  
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

async function sendChat() {
  const input = $('#chatInput');
  const btn = $('#chatSendBtn');
  const text = input.value.trim();
  
  if (!text || state.isProcessing) return;
  
  addChatMessage('user', '', text);
  input.value = '';
  btn.disabled = true;
  
  // Show typing indicator
  const msgs = $('#chatMessages');
  const typingDiv = document.createElement('div');
  typingDiv.className = 'chat-msg ai';
  typingDiv.innerHTML = '<div class="ai-name">Copilot</div><div class="typing"><span></span><span></span><span></span></div>';
  msgs.appendChild(typingDiv);
  msgs.scrollTop = msgs.scrollHeight;
  
  try {
    // Check if we're on the review step and should modify content
    if (state.currentStep === 3 && state.generatedContent) {
      showLoading();
      const modifiedContent = await AzureAIFoundry.modifyContent(state.generatedContent, text);
      state.generatedContent = modifiedContent;
      
      // Update the editable content first
      const editableEl = $('#editableContent');
      if (editableEl) {
        editableEl.innerHTML = modifiedContent;
      }
      
      // Wait a moment for DOM to update, then extract values
      setTimeout(() => {
        // Try to extract updated estimation from the visible content
        const visibleContent = editableEl ? editableEl.innerHTML : modifiedContent;
        const oldDays = state.agentOutputs?.estimation?.totalDays;
        
        updateEstimationFromContent(visibleContent);
        
        const newDays = state.agentOutputs?.estimation?.totalDays;
        const newPrice = state.agentOutputs?.pricing?.basePrice;
        
        // Update the summary cards
        updateSummaryCards();
        
        console.log('[Copilot] Updated:', { oldDays, newDays, newPrice });
        
        // Update the chat message with the new values
        if (newDays !== oldDays) {
          typingDiv.innerHTML = `<div class="ai-name">Copilot</div>Updated! Estimation changed from ${oldDays} to <strong>${newDays} days</strong>. New price: <strong>$${newPrice?.toLocaleString()}</strong>`;
        }
      }, 200);
      
      typingDiv.innerHTML = `<div class="ai-name">Copilot</div>I've updated the proposal. Refreshing summary...`;
      hideLoading();
    } else {
      // General chat response
      await AzureAIFoundry.simulateDelay(1000);
      typingDiv.innerHTML = `<div class="ai-name">Copilot</div>I understand you said: "${text}". ${getContextualResponse()}`;
    }
  } catch (e) {
    typingDiv.innerHTML = `<div class="ai-name">Copilot</div>I'm here to help! Please continue through the steps and I'll assist along the way.`;
  }
  
  msgs.scrollTop = msgs.scrollHeight;
  btn.disabled = false;
}

function getContextualResponse() {
  const stepResponses = {
    0: 'Fill in the basic info form and click Continue to proceed.',
    1: 'Upload your requirements document or describe them in the notes field, then click Submit.',
    2: 'The AI agents are processing your request. Please wait...',
    3: 'You can edit the proposal directly or tell me what changes you\'d like to make.',
    4: 'Choose your download format or start a new proposal.'
  };
  
  return stepResponses[state.currentStep] || 'How can I help you?';
}

function handleChatKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChat();
  }
}

// ─── Initialize ───────────────────────────────────────────────────────────────
function init() {
  renderNav();
  renderStep(0);
  
  // Setup chat
  $('#chatInput').addEventListener('keydown', handleChatKey);
  $('#chatSendBtn').addEventListener('click', sendChat);
  
  // Welcome message
  addChatMessage('ai', 'Copilot', 'Welcome! I\'ll guide you through the presales process. Fill in the basic info to get started, or ask me anything along the way.');
}

// Start the app
document.addEventListener('DOMContentLoaded', init);
