// Layout Store - Save and load display layout configurations
// ZS CHANGE SUMMARY (DONE BY ZS)
// ============================================================
//
// 1. LAYOUT STORAGE
//    readLayoutConfig()            - Read layout configurations from JSON file
//    writeLayoutConfig()           - Write layout configurations to JSON file
//    saveLayout()                  - Save a new layout configuration
//    getLayout()                   - Get a specific layout by name
//    getAllLayouts()               - Get all saved layouts
//    deleteLayout()                - Delete a layout by name
//
// FIND COMMAND
//    rg -n "ZS CHANGE SUMMARY|DONE BY ZS" frontend backend
// ============================================================

const fs = require('fs');
const path = require('path');

const LAYOUT_CONFIG_PATH = path.join(__dirname, 'layoutConfig.json');

function readLayoutConfig() {
    try {
        const data = fs.readFileSync(LAYOUT_CONFIG_PATH, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading layout config:', error);
        return { layouts: [] };
    }
}

function writeLayoutConfig(config) {
    try {
        fs.writeFileSync(LAYOUT_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('Error writing layout config:', error);
        return false;
    }
}

function saveLayout(layout) {
    const config = readLayoutConfig();
    
    // Check if layout with same name exists
    const existingIndex = config.layouts.findIndex(l => l.name === layout.name);
    
    if (existingIndex !== -1) {
        // Update existing layout
        config.layouts[existingIndex] = layout;
    } else {
        // Add new layout
        config.layouts.push(layout);
    }
    
    return writeLayoutConfig(config);
}

function getLayout(name) {
    const config = readLayoutConfig();
    return config.layouts.find(l => l.name === name) || null;
}

function getAllLayouts() {
    const config = readLayoutConfig();
    return config.layouts || [];
}

function deleteLayout(name) {
    const config = readLayoutConfig();
    const initialLength = config.layouts.length;
    config.layouts = config.layouts.filter(l => l.name !== name);
    
    if (config.layouts.length === initialLength) {
        return false; // Layout not found
    }
    
    return writeLayoutConfig(config);
}

module.exports = {
    saveLayout,
    getLayout,
    getAllLayouts,
    deleteLayout
};
