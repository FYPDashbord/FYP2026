// Layout Store - Save and load display layout configurations
// ZS CHANGE SUMMARY (DONE BY ZS)
// ============================================================
//
// 1. LAYOUT STORAGE
//    readLayoutConfig()            - Read layout configurations from JSON file
//    writeLayoutConfig()           - Write layout configurations to JSON file
//    saveLayout()                  - Save a new layout configuration
//    getLayout()                   - Get a specific layout by name
//    getLayoutById()               - Get a specific layout by ID
//    getAllLayouts()               - Get all saved layouts
//    deleteLayout()                - Delete a layout by name
//    updateLayout()                - Update an existing layout by ID
//
// 2. ACTIVE LAYOUT MANAGEMENT
//    setActiveLayout()            - Set a layout as the active layout for /display
//    getActiveLayout()             - Get the currently active layout
//    clearActiveLayout()           - Clear the active layout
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
        config.layouts[existingIndex] = { ...layout, id: config.layouts[existingIndex].id };
    } else {
        // Add new layout with unique ID
        const newLayout = {
            ...layout,
            id: generateLayoutId()
        };
        config.layouts.push(newLayout);
    }

    return writeLayoutConfig(config);
}

function generateLayoutId() {
    return 'layout-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
}

function getLayout(name) {
    const config = readLayoutConfig();
    return config.layouts.find(l => l.name === name) || null;
}

function getLayoutById(id) {
    const config = readLayoutConfig();
    return config.layouts.find(l => l.id === id) || null;
}

function getAllLayouts() {
    const config = readLayoutConfig();
    return config.layouts || [];
}

function deleteLayout(name) {
    const config = readLayoutConfig();
    const layoutToDelete = config.layouts.find(l => l.name === name);
    const initialLength = config.layouts.length;
    config.layouts = config.layouts.filter(l => l.name !== name);

    if (config.layouts.length === initialLength) {
        return false; // Layout not found
    }

    // If the deleted layout was the active layout, clear the reference
    if (layoutToDelete && config.activeLayout === layoutToDelete.id) {
        config.activeLayout = null;
    }

    return writeLayoutConfig(config);
}

function updateLayout(id, layoutData) {
    const config = readLayoutConfig();
    const index = config.layouts.findIndex(l => l.id === id);

    if (index === -1) {
        return false; // Layout not found
    }

    // Update the layout while preserving the original ID and name
    config.layouts[index] = {
        ...config.layouts[index],
        ...layoutData,
        id: config.layouts[index].id,
        name: config.layouts[index].name
    };

    return writeLayoutConfig(config);
}

// Active Layout Management
function setActiveLayout(id) {
    const config = readLayoutConfig();

    // Verify the layout exists
    const layoutExists = config.layouts.some(l => l.id === id);
    if (!layoutExists) {
        return false;
    }

    config.activeLayout = id;
    return writeLayoutConfig(config);
}

function getActiveLayout() {
    const config = readLayoutConfig();
    if (!config.activeLayout) {
        return null;
    }
    const layout = getLayoutById(config.activeLayout);
    // If active layout ID exists but layout was deleted, clear the reference
    if (!layout) {
        config.activeLayout = null;
        writeLayoutConfig(config);
        return null;
    }
    return layout;
}

function clearActiveLayout() {
    const config = readLayoutConfig();
    config.activeLayout = null;
    return writeLayoutConfig(config);
}

module.exports = {
    saveLayout,
    getLayout,
    getLayoutById,
    getAllLayouts,
    deleteLayout,
    updateLayout,
    setActiveLayout,
    getActiveLayout,
    clearActiveLayout
};
