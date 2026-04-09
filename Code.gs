/**
 * ============================================================
 * PROJECT DASHBOARD — Google Apps Script Backend
 * ============================================================
 * 
 * This script provides a REST-like API for the Project Dashboard.
 * It reads from and writes to the connected Google Spreadsheet.
 * 
 * SPREADSHEET ID: 1Ib2QG_hSqxdW5uY_IMO_TJw2rL8u-3dSrZa3eNzW7Do
 * 
 * DEPLOYMENT:
 *   1. Open the spreadsheet → Extensions → Apps Script
 *   2. Paste this entire file into Code.gs
 *   3. Deploy → New Deployment → Web App
 *      - Execute as: Me
 *      - Who has access: Anyone
 *   4. Copy the Web App URL and paste it into app.js CONFIG.APPS_SCRIPT_URL
 * 
 * ENDPOINTS (via GET params):
 *   ?action=getData          → Returns all data from Projects, PD, Complete tabs
 *   ?action=addRow&payload=  → Adds a new row to the specified tab
 *   ?action=updateRow&payload= → Updates a field or full row in the specified tab
 * 
 * GUARDRAILS:
 *   - NEVER reads from or writes to "AI Assistants" tab
 *   - NEVER deletes rows
 *   - Validates all inputs before writing
 */

// ============================================================
// CONFIGURATION
// ============================================================
const SPREADSHEET_ID = '1Ib2QG_hSqxdW5uY_IMO_TJw2rL8u-3dSrZa3eNzW7Do';
const ALLOWED_TABS = ['Projects', 'PD', 'Complete'];
const BLOCKED_TABS = ['AI Assistants'];

/**
 * Column mappings for each tab.
 * Maps our normalized field names to 1-based column indices.
 */
const COLUMN_MAP = {
  'Projects': {
    priority: 1,   // Column A
    task: 2,       // Column B
    type: 3,       // Column C
    status: 4,     // Column D
    documents: 5,  // Column E
    lead: 6,       // Column F
    notes: 7,      // Column G
  },
  'PD': {
    task: 1,       // Column A
    type: 2,       // Column B
    status: 3,     // Column C
    lead: 4,       // Column D
    notes: 5,      // Column E
    // No priority or documents columns
  },
  'Complete': {
    task: 1,       // Column A
    type: 2,       // Column B
    status: 3,     // Column C
    documents: 4,  // Column D
    lead: 5,       // Column E
    notes: 6,      // Column F
    // No priority column
  },
};

// ============================================================
// MAIN REQUEST HANDLER
// ============================================================
function doGet(e) {
  const action = (e.parameter.action || '').trim();
  const callback = (e.parameter.callback || '').trim();
  
  let result;
  
  try {
    switch (action) {
      case 'getData':
        result = handleGetData();
        break;
      case 'addRow':
        result = handleAddRow(e.parameter.payload);
        break;
      case 'updateRow':
        result = handleUpdateRow(e.parameter.payload);
        break;
      default:
        result = { error: 'Unknown action: ' + action };
    }
  } catch (err) {
    result = { error: err.message || 'Unknown error' };
  }
  
  // Return as JSONP if callback provided, otherwise plain JSON
  const jsonStr = JSON.stringify(result);
  
  if (callback) {
    return ContentService
      .createTextOutput(callback + '(' + jsonStr + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  
  return ContentService
    .createTextOutput(jsonStr)
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================
// GET DATA — Read all rows from allowed tabs
// ============================================================
function handleGetData() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const allItems = [];
  
  ALLOWED_TABS.forEach(function(tabName) {
    const sheet = ss.getSheetByName(tabName);
    if (!sheet) return;
    
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return; // Only header, no data
    
    const colMap = COLUMN_MAP[tabName];
    const maxCol = Math.max.apply(null, Object.values(colMap));
    const data = sheet.getRange(2, 1, lastRow - 1, maxCol).getValues();
    
    data.forEach(function(row, idx) {
      const taskCol = colMap.task - 1; // 0-based array index
      const taskValue = (row[taskCol] || '').toString().trim();
      
      // Skip empty rows
      if (!taskValue) return;
      
      const item = {
        tab: tabName,
        rowIndex: idx + 2, // 1-based row number in sheet (accounting for header)
        task: taskValue,
        type: getVal(row, colMap.type),
        status: getVal(row, colMap.status),
        documents: getVal(row, colMap.documents),
        lead: getVal(row, colMap.lead),
        notes: getVal(row, colMap.notes),
        priority: false,
      };
      
      // Handle priority (only Projects tab has it)
      if (colMap.priority) {
        var priVal = row[colMap.priority - 1];
        item.priority = (priVal === true || priVal === 'TRUE' || priVal === 'true');
      }
      
      allItems.push(item);
    });
  });
  
  return { data: allItems };
}

/**
 * Safely get a cell value from a row array.
 */
function getVal(row, colIndex) {
  if (!colIndex) return '';
  var idx = colIndex - 1;
  if (idx < 0 || idx >= row.length) return '';
  return (row[idx] || '').toString().trim();
}

// ============================================================
// ADD ROW — Append a new row to the specified tab
// ============================================================
function handleAddRow(payloadStr) {
  if (!payloadStr) throw new Error('Missing payload');
  
  var payload;
  try {
    payload = JSON.parse(payloadStr);
  } catch (e) {
    throw new Error('Invalid JSON payload');
  }
  
  var tabName = (payload.tab || '').trim();
  
  // Validate tab
  if (ALLOWED_TABS.indexOf(tabName) === -1) {
    throw new Error('Invalid tab: ' + tabName + '. Allowed: ' + ALLOWED_TABS.join(', '));
  }
  
  if (BLOCKED_TABS.indexOf(tabName) !== -1) {
    throw new Error('Cannot write to tab: ' + tabName);
  }
  
  // Validate required field
  var taskValue = (payload.task || '').trim();
  if (!taskValue) {
    throw new Error('Project/Task name is required');
  }
  
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) throw new Error('Tab not found: ' + tabName);
  
  var colMap = COLUMN_MAP[tabName];
  var maxCol = Math.max.apply(null, Object.values(colMap));
  
  // Build the row array
  var newRow = new Array(maxCol).fill('');
  
  // Set task
  newRow[colMap.task - 1] = taskValue;
  
  // Set type
  if (colMap.type && payload.type) {
    newRow[colMap.type - 1] = payload.type.trim();
  }
  
  // Set status
  if (colMap.status && payload.status) {
    newRow[colMap.status - 1] = payload.status.trim();
  }
  
  // Set documents
  if (colMap.documents && payload.documents) {
    newRow[colMap.documents - 1] = payload.documents.trim();
  }
  
  // Set lead
  if (colMap.lead && payload.lead) {
    newRow[colMap.lead - 1] = payload.lead.trim();
  }
  
  // Set notes
  if (colMap.notes && payload.notes) {
    newRow[colMap.notes - 1] = payload.notes.trim();
  }
  
  // Set priority (only for tabs that support it)
  if (colMap.priority) {
    newRow[colMap.priority - 1] = payload.priority ? 'TRUE' : 'FALSE';
  }
  
  // Append after the last row with content
  sheet.appendRow(newRow);
  
  return { success: true, message: 'Row added to ' + tabName };
}

// ============================================================
// UPDATE ROW — Update a specific row in the specified tab
// ============================================================
function handleUpdateRow(payloadStr) {
  if (!payloadStr) throw new Error('Missing payload');
  
  var payload;
  try {
    payload = JSON.parse(payloadStr);
  } catch (e) {
    throw new Error('Invalid JSON payload');
  }
  
  var tabName = (payload.tab || '').trim();
  var rowIndex = parseInt(payload.rowIndex);
  
  // Validate tab
  if (ALLOWED_TABS.indexOf(tabName) === -1) {
    throw new Error('Invalid tab: ' + tabName);
  }
  
  if (BLOCKED_TABS.indexOf(tabName) !== -1) {
    throw new Error('Cannot write to tab: ' + tabName);
  }
  
  // Validate row index
  if (!rowIndex || rowIndex < 2) {
    throw new Error('Invalid row index: ' + rowIndex);
  }
  
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) throw new Error('Tab not found: ' + tabName);
  
  var colMap = COLUMN_MAP[tabName];
  
  // CASE 1: Single field update (from inline edit)
  if (payload.field && payload.value !== undefined) {
    var field = payload.field;
    if (!colMap[field]) {
      throw new Error('Unknown field for tab ' + tabName + ': ' + field);
    }
    var colIdx = colMap[field];
    sheet.getRange(rowIndex, colIdx).setValue(payload.value);
    return { success: true, message: 'Updated ' + field + ' in row ' + rowIndex };
  }
  
  // CASE 2: Full row update (from modal edit)
  if (payload.data) {
    var data = payload.data;
    
    if (colMap.task && data.task !== undefined) {
      sheet.getRange(rowIndex, colMap.task).setValue(data.task);
    }
    if (colMap.type && data.type !== undefined) {
      sheet.getRange(rowIndex, colMap.type).setValue(data.type);
    }
    if (colMap.status && data.status !== undefined) {
      sheet.getRange(rowIndex, colMap.status).setValue(data.status);
    }
    if (colMap.documents && data.documents !== undefined) {
      sheet.getRange(rowIndex, colMap.documents).setValue(data.documents);
    }
    if (colMap.lead && data.lead !== undefined) {
      sheet.getRange(rowIndex, colMap.lead).setValue(data.lead);
    }
    if (colMap.notes && data.notes !== undefined) {
      sheet.getRange(rowIndex, colMap.notes).setValue(data.notes);
    }
    if (colMap.priority && data.priority !== undefined) {
      sheet.getRange(rowIndex, colMap.priority).setValue(data.priority ? 'TRUE' : 'FALSE');
    }
    
    return { success: true, message: 'Updated row ' + rowIndex + ' in ' + tabName };
  }
  
  throw new Error('Must provide either field+value or data object');
}
