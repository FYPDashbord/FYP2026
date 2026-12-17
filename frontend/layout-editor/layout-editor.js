// Layout Editor - Graphical Canvas for Positioning Elements
// ZS CHANGE SUMMARY (DONE BY ZS)
// ============================================================
//
// 1. DRAG AND DROP FUNCTIONALITY
//    dragElement()                   - Enable drag for canvas elements
//    handleDragStart()              - Handle palette item drag start
//    handleDragOver()               - Handle canvas drag over
//    handleDrop()                   - Handle element drop on canvas
//
// 2. RESIZE FUNCTIONALITY
//    makeResizable()                - Add resize handles to elements
//    handleResize()                 - Handle element resize
//
// 3. LAYOUT MANAGEMENT
//    saveLayout()                   - Save current layout to server
//    loadLayout()                   - Load layout from server
//    resetCanvas()                  - Clear all elements from canvas
//
// 4. CANVAS CONTROLS
//    zoomIn(), zoomOut(), zoomReset() - Canvas zoom controls
//    snapToGrid toggle              - Enable/disable grid snapping
//    showGuides toggle             - Show/hide grid overlay
//
// FIND COMMAND
//    rg -n "ZS CHANGE SUMMARY|DONE BY ZS" frontend backend
// ============================================================

// State
let elements = [];
let selectedElement = null;
let zoomLevel = 1;
let snapToGrid = true;
let showGuides = true;
let canvasWidth = 1920;
let canvasHeight = 1080;
let isDragging = false;
let isResizing = false;
let dragOffset = { x: 0, y: 0 };

// Element type configurations
const elementTypes = {
    pulse: { label: 'Pulse Dashboard', icon: '💓', defaultWidth: 600, defaultHeight: 500, url: '/pulse/pulse.html', minWidth: 300, minHeight: 300, maxWidth: 1920, maxHeight: 1080 },
    tree: { label: 'Digital Tree', icon: '🌳', defaultWidth: 800, defaultHeight: 600, url: '/tree/tree.html', minWidth: 400, minHeight: 400, maxWidth: 1920, maxHeight: 1080 },
    '3dtree': { label: '3D Tree', icon: '🌲', defaultWidth: 800, defaultHeight: 600, url: '/3dTree/3dTree.html', minWidth: 400, minHeight: 400, maxWidth: 1920, maxHeight: 1080 },
    pledgeboard: { label: 'Pledgeboard', icon: '📜', defaultWidth: 500, defaultHeight: 400, url: '/pledgeboard/Pledgeboard.html', minWidth: 300, minHeight: 250, maxWidth: 1920, maxHeight: 1080 }
};

// DOM Elements
const canvas = document.getElementById('layoutCanvas');
const paletteItems = document.querySelectorAll('.palette-item');
const zoomLevelDisplay = document.getElementById('zoomLevel');
const canvasSizeInfo = document.getElementById('canvasSizeInfo');
const propertiesContent = document.getElementById('propertiesContent');
const savedLayoutsList = document.getElementById('savedLayoutsList');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeCanvas();
    initializePalette();
    initializeToolbar();
    initializeControls();
    loadSavedLayoutsList();
});

function initializeCanvas() {
    canvas.style.width = canvasWidth + 'px';
    canvas.style.height = canvasHeight + 'px';
    canvasSizeInfo.textContent = `${canvasWidth} x ${canvasHeight}`;

    // Handle drag over
    canvas.addEventListener('dragover', handleDragOver);
    canvas.addEventListener('drop', handleDrop);

    // Handle click for selection
    canvas.addEventListener('click', (e) => {
        if (e.target === canvas || e.target.classList.contains('grid-overlay')) {
            deselectElement();
        }
    });

    // Auto-fit zoom to canvas
    autoFitZoom();
}

function initializePalette() {
    paletteItems.forEach(item => {
        item.addEventListener('dragstart', handleDragStart);
    });
}

function initializeToolbar() {
    document.getElementById('zoomIn').addEventListener('click', () => zoomIn());
    document.getElementById('zoomOut').addEventListener('click', () => zoomOut());
    document.getElementById('zoomReset').addEventListener('click', () => zoomReset());
    document.getElementById('snapToGrid').addEventListener('click', toggleSnapToGrid);
    document.getElementById('showGuides').addEventListener('click', toggleShowGuides);
}

function initializeControls() {
    document.getElementById('displayPreset').addEventListener('change', handlePresetChange);
    document.getElementById('applyCanvasSize').addEventListener('click', applyCanvasSize);
    document.getElementById('saveLayout').addEventListener('click', saveLayout);
    document.getElementById('loadLayout').addEventListener('click', () => loadLayout('default'));
    document.getElementById('resetLayout').addEventListener('click', resetCanvas);
    document.getElementById('previewLayout').addEventListener('click', previewLayout);
}

// Drag and Drop
function handleDragStart(e) {
    const type = e.target.closest('.palette-item').dataset.type;
    e.dataTransfer.setData('elementType', type);
    e.dataTransfer.effectAllowed = 'copy';
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
}

function handleDrop(e) {
    e.preventDefault();
    const type = e.dataTransfer.getData('elementType');
    if (!type || !elementTypes[type]) return;

    // Check if element of this type already exists
    const existingElement = elements.find(el => el.type === type);
    if (existingElement) {
        alert(`A ${elementTypes[type].label} already exists on the canvas. Remove it first if you want to replace it.`);
        return;
    }

    const rect = canvas.getBoundingClientRect();
    const config = elementTypes[type];
    let x = (e.clientX - rect.left) / zoomLevel;
    let y = (e.clientY - rect.top) / zoomLevel;

    // Boundary check - ensure element fits within canvas
    const maxX = canvasWidth - config.defaultWidth;
    const maxY = canvasHeight - config.defaultHeight;
    x = Math.max(0, Math.min(x, maxX));
    y = Math.max(0, Math.min(y, maxY));

    // Apply grid snapping if enabled
    if (snapToGrid) {
        x = snapValue(x);
        y = snapValue(y);
        // Re-check boundaries after snapping
        x = Math.max(0, Math.min(x, maxX));
        y = Math.max(0, Math.min(y, maxY));
    }

    createCanvasElement(type, x, y);
}

function createCanvasElement(type, x, y) {
    const config = elementTypes[type];
    const id = 'element-' + Date.now();

    const element = document.createElement('div');
    element.className = 'canvas-element';
    element.id = id;
    element.dataset.type = type;
    element.style.left = snapToGrid ? snapValue(x) + 'px' : x + 'px';
    element.style.top = snapToGrid ? snapValue(y) + 'px' : y + 'px';
    element.style.width = config.defaultWidth + 'px';
    element.style.height = config.defaultHeight + 'px';

    // Add label
    const label = document.createElement('span');
    label.className = 'element-label';
    label.textContent = config.icon + ' ' + config.label;
    element.appendChild(label);

    // Add resize handles
    const positions = ['se', 'sw', 'ne', 'nw'];
    positions.forEach(pos => {
        const handle = document.createElement('div');
        handle.className = `resize-handle ${pos}`;
        handle.dataset.position = pos;
        element.appendChild(handle);
    });

    canvas.appendChild(element);

    // Make draggable and resizable
    makeDraggable(element);
    makeResizable(element);

    // Add to elements array
    elements.push({
        id,
        type,
        x: parseInt(element.style.left),
        y: parseInt(element.style.top),
        width: config.defaultWidth,
        height: config.defaultHeight
    });

    // Select the new element
    selectElement(element);
}

function makeDraggable(element) {
    element.addEventListener('mousedown', (e) => {
        if (e.target.classList.contains('resize-handle')) return;
        
        isDragging = true;
        selectElement(element);

        const rect = canvas.getBoundingClientRect();
        dragOffset.x = (e.clientX - rect.left) / zoomLevel - parseInt(element.style.left);
        dragOffset.y = (e.clientY - rect.top) / zoomLevel - parseInt(element.style.top);

        const moveHandler = (e) => {
            if (!isDragging) return;

            const rect = canvas.getBoundingClientRect();
            let newX = (e.clientX - rect.left) / zoomLevel - dragOffset.x;
            let newY = (e.clientY - rect.top) / zoomLevel - dragOffset.y;

            // Boundary check
            const elementWidth = parseInt(element.style.width);
            const elementHeight = parseInt(element.style.height);
            newX = Math.max(0, Math.min(newX, canvasWidth - elementWidth));
            newY = Math.max(0, Math.min(newY, canvasHeight - elementHeight));

            if (snapToGrid) {
                newX = snapValue(newX);
                newY = snapValue(newY);
            }

            element.style.left = newX + 'px';
            element.style.top = newY + 'px';

            updateElementData(element.id, { x: newX, y: newY });
        };

        const upHandler = () => {
            isDragging = false;
            document.removeEventListener('mousemove', moveHandler);
            document.removeEventListener('mouseup', upHandler);
        };

        document.addEventListener('mousemove', moveHandler);
        document.addEventListener('mouseup', upHandler);
    });
}

function makeResizable(element) {
    const handles = element.querySelectorAll('.resize-handle');
    const type = element.dataset.type;
    const config = elementTypes[type];

    handles.forEach(handle => {
        handle.addEventListener('mousedown', (e) => {
            e.stopPropagation();
            isResizing = true;
            const position = handle.dataset.position;
            const startX = e.clientX;
            const startY = e.clientY;
            const startWidth = parseInt(element.style.width);
            const startHeight = parseInt(element.style.height);
            const startLeft = parseInt(element.style.left);
            const startTop = parseInt(element.style.top);

            const moveHandler = (e) => {
                if (!isResizing) return;

                const dx = (e.clientX - startX) / zoomLevel;
                const dy = (e.clientY - startY) / zoomLevel;

                let newWidth = startWidth;
                let newHeight = startHeight;
                let newLeft = startLeft;
                let newTop = startTop;

                if (position.includes('e')) {
                    newWidth = Math.max(config.minWidth, Math.min(config.maxWidth, startWidth + dx));
                }
                if (position.includes('w')) {
                    newWidth = Math.max(config.minWidth, Math.min(config.maxWidth, startWidth - dx));
                    newLeft = startLeft + startWidth - newWidth;
                }
                if (position.includes('s')) {
                    newHeight = Math.max(config.minHeight, Math.min(config.maxHeight, startHeight + dy));
                }
                if (position.includes('n')) {
                    newHeight = Math.max(config.minHeight, Math.min(config.maxHeight, startHeight - dy));
                    newTop = startTop + startHeight - newHeight;
                }

                // Boundary constraints - keep element within canvas
                if (position.includes('w')) {
                    newLeft = Math.max(0, newLeft);
                }
                if (position.includes('n')) {
                    newTop = Math.max(0, newTop);
                }
                if (position.includes('e')) {
                    newLeft = Math.min(newLeft, canvasWidth - newWidth);
                }
                if (position.includes('s')) {
                    newTop = Math.min(newTop, canvasHeight - newHeight);
                }

                if (snapToGrid) {
                    newWidth = snapValue(newWidth);
                    newHeight = snapValue(newHeight);
                    newLeft = snapValue(newLeft);
                    newTop = snapValue(newTop);
                }

                element.style.width = newWidth + 'px';
                element.style.height = newHeight + 'px';
                element.style.left = newLeft + 'px';
                element.style.top = newTop + 'px';

                updateElementData(element.id, {
                    width: newWidth,
                    height: newHeight,
                    x: newLeft,
                    y: newTop
                });
            };

            const upHandler = () => {
                isResizing = false;
                document.removeEventListener('mousemove', moveHandler);
                document.removeEventListener('mouseup', upHandler);
            };

            document.addEventListener('mousemove', moveHandler);
            document.addEventListener('mouseup', upHandler);
        });
    });
}

function snapValue(value) {
    return Math.round(value / 20) * 20;
}

// Selection
function selectElement(element) {
    deselectElement();
    selectedElement = element;
    element.classList.add('selected');
    showProperties(element);
}

function deselectElement() {
    if (selectedElement) {
        selectedElement.classList.remove('selected');
        selectedElement = null;
    }
    hideProperties();
}

// Properties Panel
function showProperties(element) {
    const type = element.dataset.type;
    const config = elementTypes[type];

    propertiesContent.innerHTML = `
        <div class="property-row">
            <label>Type</label>
            <span>${config.label}</span>
        </div>
        <div class="property-row">
            <label>X Position</label>
            <input type="number" id="propX" value="${parseInt(element.style.left)}">
        </div>
        <div class="property-row">
            <label>Y Position</label>
            <input type="number" id="propY" value="${parseInt(element.style.top)}">
        </div>
        <div class="property-row">
            <label>Width</label>
            <input type="number" id="propWidth" value="${parseInt(element.style.width)}">
        </div>
        <div class="property-row">
            <label>Height</label>
            <input type="number" id="propHeight" value="${parseInt(element.style.height)}">
        </div>
        <div class="property-row">
            <label>Z-Index</label>
            <input type="number" id="propZIndex" value="${element.style.zIndex || 1}">
        </div>
        <button class="btn btn-primary" onclick="applyProperties()">Apply</button>
        <button class="btn btn-danger" onclick="deleteSelectedElement()">Delete</button>
    `;

    // Add event listeners
    document.getElementById('propX').addEventListener('change', (e) => {
        const value = parseInt(e.target.value);
        const elementWidth = parseInt(element.style.width);
        const maxX = canvasWidth - elementWidth;
        const clampedValue = Math.max(0, Math.min(value, maxX));
        e.target.value = clampedValue;
        element.style.left = clampedValue + 'px';
        updateElementData(element.id, { x: clampedValue });
    });
    document.getElementById('propY').addEventListener('change', (e) => {
        const value = parseInt(e.target.value);
        const elementHeight = parseInt(element.style.height);
        const maxY = canvasHeight - elementHeight;
        const clampedValue = Math.max(0, Math.min(value, maxY));
        e.target.value = clampedValue;
        element.style.top = clampedValue + 'px';
        updateElementData(element.id, { y: clampedValue });
    });
    document.getElementById('propWidth').addEventListener('change', (e) => {
        const value = parseInt(e.target.value);
        const clampedValue = Math.max(config.minWidth, Math.min(value, config.maxWidth));
        e.target.value = clampedValue;
        element.style.width = clampedValue + 'px';
        
        // Adjust X position if element would extend beyond canvas
        const currentX = parseInt(element.style.left);
        const maxX = canvasWidth - clampedValue;
        if (currentX > maxX) {
            const newX = maxX;
            element.style.left = newX + 'px';
            document.getElementById('propX').value = newX;
            updateElementData(element.id, { width: clampedValue, x: newX });
        } else {
            updateElementData(element.id, { width: clampedValue });
        }
    });
    document.getElementById('propHeight').addEventListener('change', (e) => {
        const value = parseInt(e.target.value);
        const clampedValue = Math.max(config.minHeight, Math.min(value, config.maxHeight));
        e.target.value = clampedValue;
        element.style.height = clampedValue + 'px';
        
        // Adjust Y position if element would extend beyond canvas
        const currentY = parseInt(element.style.top);
        const maxY = canvasHeight - clampedValue;
        if (currentY > maxY) {
            const newY = maxY;
            element.style.top = newY + 'px';
            document.getElementById('propY').value = newY;
            updateElementData(element.id, { height: clampedValue, y: newY });
        } else {
            updateElementData(element.id, { height: clampedValue });
        }
    });
    document.getElementById('propZIndex').addEventListener('change', (e) => {
        element.style.zIndex = e.target.value;
    });
}

function hideProperties() {
    propertiesContent.innerHTML = '<p class="empty-state">Select an element to edit properties</p>';
}

function applyProperties() {
    if (!selectedElement) return;
    // Properties are applied in real-time via event listeners
}

function deleteSelectedElement() {
    if (!selectedElement) return;
    const id = selectedElement.id;
    selectedElement.remove();
    elements = elements.filter(el => el.id !== id);
    selectedElement = null;
    hideProperties();
}

function updateElementData(id, updates) {
    const index = elements.findIndex(el => el.id === id);
    if (index !== -1) {
        elements[index] = { ...elements[index], ...updates };
    }
}

// Canvas Controls
function zoomIn() {
    zoomLevel = Math.min(zoomLevel + 0.1, 2);
    applyZoom();
}

function zoomOut() {
    zoomLevel = Math.max(zoomLevel - 0.1, 0.1);
    applyZoom();
}

function zoomReset() {
    autoFitZoom();
}

function autoFitZoom() {
    const canvasWrapper = document.querySelector('.canvas-wrapper');
    if (!canvasWrapper) return;

    const wrapperWidth = canvasWrapper.clientWidth - 80; // 40px padding on each side
    const wrapperHeight = canvasWrapper.clientHeight - 80;

    const scaleX = wrapperWidth / canvasWidth;
    const scaleY = wrapperHeight / canvasHeight;
    
    // Use the smaller scale to fit both dimensions
    zoomLevel = Math.min(scaleX, scaleY, 1); // Cap at 1 to avoid enlarging
    zoomLevel = Math.max(zoomLevel, 0.1); // Minimum 10%
    
    applyZoom();
}

function applyZoom() {
    canvas.style.transform = `scale(${zoomLevel})`;
    zoomLevelDisplay.textContent = Math.round(zoomLevel * 100) + '%';
}

function toggleSnapToGrid() {
    snapToGrid = !snapToGrid;
    document.getElementById('snapToGrid').classList.toggle('active', snapToGrid);
}

function toggleShowGuides() {
    showGuides = !showGuides;
    document.getElementById('showGuides').classList.toggle('active', showGuides);
    canvas.classList.toggle('show-guides', showGuides);
    canvas.classList.toggle('hide-guides', !showGuides);
}

// Layout Controls
function handlePresetChange(e) {
    const preset = e.target.value;
    switch (preset) {
        case 'standard':
            setCanvasSize(1920, 1080);
            break;
        case 'ultrawide':
            setCanvasSize(7680, 2160);
            break;
        case 'dual-screen':
            setCanvasSize(3840, 1080);
            break;
        case 'custom':
            // Let user manually set size
            break;
    }
}

function setCanvasSize(width, height) {
    document.getElementById('canvasWidth').value = width;
    document.getElementById('canvasHeight').value = height;
    applyCanvasSize();
}

function applyCanvasSize() {
    canvasWidth = parseInt(document.getElementById('canvasWidth').value) || 1920;
    canvasHeight = parseInt(document.getElementById('canvasHeight').value) || 1080;
    canvas.style.width = canvasWidth + 'px';
    canvas.style.height = canvasHeight + 'px';
    canvasSizeInfo.textContent = `${canvasWidth} x ${canvasHeight}`;
}

// Layout Management
async function saveLayout() {
    const layoutName = prompt('Enter layout name:', 'My Layout');
    if (!layoutName) return;

    const layout = {
        name: layoutName,
        canvasWidth,
        canvasHeight,
        elements: elements.map(el => ({
            type: el.type,
            x: el.x,
            y: el.y,
            width: el.width,
            height: el.height
        }))
    };

    try {
        const response = await fetch('/api/admin/layout-editor', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(layout)
        });

        if (response.ok) {
            alert('Layout saved successfully!');
            loadSavedLayoutsList();
        } else {
            alert('Failed to save layout');
        }
    } catch (error) {
        console.error('Error saving layout:', error);
        alert('Error saving layout');
    }
}

async function loadLayout(name) {
    try {
        const response = await fetch(`/api/admin/layout-editor/${name}`);
        if (!response.ok) {
            alert('Layout not found');
            return;
        }

        const layout = await response.json();
        applyLayout(layout);
    } catch (error) {
        console.error('Error loading layout:', error);
        alert('Error loading layout');
    }
}

function applyLayout(layout) {
    resetCanvas();

    canvasWidth = layout.canvasWidth;
    canvasHeight = layout.canvasHeight;
    canvas.style.width = canvasWidth + 'px';
    canvas.style.height = canvasHeight + 'px';
    document.getElementById('canvasWidth').value = canvasWidth;
    document.getElementById('canvasHeight').value = canvasHeight;
    canvasSizeInfo.textContent = `${canvasWidth} x ${canvasHeight}`;

    layout.elements.forEach(el => {
        createCanvasElement(el.type, el.x, el.y);
        const element = document.getElementById(elements[elements.length - 1].id);
        if (element) {
            element.style.width = el.width + 'px';
            element.style.height = el.height + 'px';
        }
    });
}

function resetCanvas() {
    canvas.querySelectorAll('.canvas-element').forEach(el => el.remove());
    elements = [];
    selectedElement = null;
    hideProperties();
}

function previewLayout() {
    // Open the display page with current layout
    const layoutData = encodeURIComponent(JSON.stringify({
        canvasWidth,
        canvasHeight,
        elements
    }));
    window.open(`/display?layout=${layoutData}`, '_blank');
}

async function loadSavedLayoutsList() {
    try {
        const response = await fetch('/api/admin/layout-editor');
        if (!response.ok) return;

        const layouts = await response.json();
        renderSavedLayoutsList(layouts);
    } catch (error) {
        console.error('Error loading layouts list:', error);
    }
}

function renderSavedLayoutsList(layouts) {
    if (!layouts || layouts.length === 0) {
        savedLayoutsList.innerHTML = '<p class="empty-state">No saved layouts</p>';
        return;
    }

    savedLayoutsList.innerHTML = layouts.map(layout => `
        <div class="saved-item">
            <span>${layout.name}</span>
            <div class="saved-item-actions">
                <button class="btn-load" onclick="loadLayout('${layout.name}')">Load</button>
                <button class="btn-delete" onclick="deleteLayout('${layout.name}')">Delete</button>
            </div>
        </div>
    `).join('');
}

async function deleteLayout(name) {
    if (!confirm(`Delete layout "${name}"?`)) return;

    try {
        const response = await fetch(`/api/admin/layout-editor/${name}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            loadSavedLayoutsList();
        } else {
            alert('Failed to delete layout');
        }
    } catch (error) {
        console.error('Error deleting layout:', error);
        alert('Error deleting layout');
    }
}
