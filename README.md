# Presales Copilot

An AI-powered presales assistant that analyzes client requirements, designs solution architecture, estimates effort, calculates pricing, and generates proposals.

![Presales Copilot](https://img.shields.io/badge/Azure-AI%20Foundry-blue) ![Status](https://img.shields.io/badge/Status-MVP-green)

## Features

- **Step-by-step Wizard**: Guided UI for collecting client requirements
- **PDF Upload**: Extract text from uploaded PDF documents
- **Multi-Agent Processing**: 
  - Requirement Analyzer
  - Architect Agent
  - Estimation Agent (fine-tuned model)
  - Pricing Agent
  - Proposal Generator
- **Copilot Chat**: Modify proposal content using natural language
- **Export**: Download as PDF or HTML

## Tech Stack

- **Frontend**: Vanilla HTML/CSS/JavaScript
- **AI**: Azure AI Foundry / Azure OpenAI
- **PDF Extraction**: PDF.js
- **PDF Generation**: html2pdf.js

## Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/YOUR-USERNAME/presales-copilot.git
   ```

2. Configure Azure AI Foundry credentials in `app.js`:
   ```javascript
   const AzureAIFoundry = {
     baseEndpoint: 'https://YOUR-RESOURCE.cognitiveservices.azure.com',
     apiKey: 'YOUR-API-KEY',
     apiVersion: '2025-01-01-preview',
     deployments: {
       general: 'YOUR-DEPLOYMENT-NAME',
       estimation: 'YOUR-ESTIMATION-MODEL-DEPLOYMENT'
     }
   };
   ```

3. Open `index.html` in a browser or serve with a local server:
   ```bash
   npx serve .
   ```

## Usage

1. **Basic Info**: Enter client company details
2. **Requirements**: Upload PDF/TXT or describe requirements
3. **AI Processing**: Watch agents analyze and generate proposal
4. **Review & Edit**: Edit directly or use Copilot chat to modify
5. **Export**: Download as PDF or HTML

## Copilot Commands

On the Review step, use natural language to modify the proposal:
- "Change the total estimation to 100 days"
- "Update the pricing to $50,000"
- "Add a section about security compliance"
- "Make the executive summary more concise"

## Project Structure

```
presales-copilot/
├── index.html      # Main HTML structure
├── styles.css      # Dark theme styling
├── app.js          # Application logic & Azure AI integration
└── README.md       # Documentation
```

## Azure AI Foundry Setup

1. Create an Azure OpenAI resource
2. Deploy a model (e.g., GPT-4)
3. Optionally fine-tune a model for estimation
4. Copy endpoint URL and API key to `app.js`

## License

MIT License

## Author

Built with Cursor AI
