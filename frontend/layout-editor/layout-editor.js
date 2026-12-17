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
let idCounter = 0;

// Grid size for snapping
const GRID_SIZE = 20;

// Shared validation functions
function snapValue(value) {
    return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

function clampValue(value, min, max) {
    return Math.max(min, Math.min(value, max));
}

function validateElementPosition(x, y, width, height) {
    // Ensure position is non-negative
    let validX = Math.max(0, x);
    let validY = Math.max(0, y);

    // Ensure element stays within canvas boundaries
    validX = Math.min(validX, canvasWidth - width);
    validY = Math.min(validY, canvasHeight - height);

    // If element is larger than canvas, position at 0
    if (width > canvasWidth) validX = 0;
    if (height > canvasHeight) validY = 0;

    return { x: validX, y: validY };
}

function validateElementDimensions(width, height, config) {
    // Clamp to element type constraints
    let validWidth = clampValue(width, config.minWidth, config.maxWidth);
    let validHeight = clampValue(height, config.minHeight, config.maxHeight);

    // Also clamp to canvas size (element cannot exceed canvas)
    validWidth = Math.min(validWidth, canvasWidth);
    validHeight = Math.min(validHeight, canvasHeight);

    return { width: validWidth, height: validHeight };
}

function applyGridAndBoundary(x, y, width, height, config, applySnap = true) {
    // First validate dimensions
    const dims = validateElementDimensions(width, height, config);

    // Apply grid snapping if enabled
    let snappedX = x;
    let snappedY = y;
    let snappedWidth = dims.width;
    let snappedHeight = dims.height;

    if (applySnap && snapToGrid) {
        snappedX = snapValue(x);
        snappedY = snapValue(y);
        snappedWidth = snapValue(dims.width);
        snappedHeight = snapValue(dims.height);

        // Re-validate dimensions after snapping (ensure they don't go below minimum)
        snappedWidth = Math.max(config.minWidth, snappedWidth);
        snappedHeight = Math.max(config.minHeight, snappedHeight);
    }

    // Then validate position with the final dimensions
    const pos = validateElementPosition(snappedX, snappedY, snappedWidth, snappedHeight);

    return {
        x: pos.x,
        y: pos.y,
        width: snappedWidth,
        height: snappedHeight
    };
}

function parseNumber(value, defaultValue = 0) {
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? defaultValue : parsed;
}

function generateElementId() {
    idCounter++;
    return 'element-' + Date.now() + '-' + idCounter;
}

// Element type configurations
const elementTypes = {
    pulse: { label: 'Pulse Dashboard', icon: '💓', defaultWidth: 600, defaultHeight: 500, url: '/pulse/pulse.html', minWidth: 300, minHeight: 300, maxWidth: 7680, maxHeight: 2160 },
    tree: { label: 'Digital Tree', icon: '🌳', defaultWidth: 800, defaultHeight: 600, url: '/tree/tree.html', minWidth: 400, minHeight: 400, maxWidth: 7680, maxHeight: 2160 },
    '3dtree': { label: '3D Tree', icon: '🌲', defaultWidth: 800, defaultHeight: 600, url: '/3dTree/3dTree.html', minWidth: 400, minHeight: 400, maxWidth: 7680, maxHeight: 2160 },
    pledgeboard: { label: 'Pledgeboard', icon: '📜', defaultWidth: 500, defaultHeight: 400, url: '/pledgeboard/Pledgeboard.html', minWidth: 300, minHeight: 250, maxWidth: 7680, maxHeight: 2160 }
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
    document.getElementById('loadLayout').addEventListener('click', () => {
        const name = prompt('Enter layout name to load:');
        if (name) loadLayout(name);
    });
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

    // Use shared validation function
    const validated = applyGridAndBoundary(x, y, config.defaultWidth, config.defaultHeight, config);

    createCanvasElement(type, validated.x, validated.y, validated.width, validated.height);
}

function createCanvasElement(type, x, y, width = null, height = null) {
    const config = elementTypes[type];
    const id = generateElementId();

    // Use provided dimensions or defaults
    const finalWidth = width !== null ? width : config.defaultWidth;
    const finalHeight = height !== null ? height : config.defaultHeight;

    const element = document.createElement('div');
    element.className = 'canvas-element';
    element.id = id;
    element.dataset.type = type;
    element.style.left = x + 'px';
    element.style.top = y + 'px';
    element.style.width = finalWidth + 'px';
    element.style.height = finalHeight + 'px';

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
        x: x,
        y: y,
        width: finalWidth,
        height: finalHeight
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

            const elementWidth = parseInt(element.style.width);
            const elementHeight = parseInt(element.style.height);

            // Use shared validation
            const validated = applyGridAndBoundary(newX, newY, elementWidth, elementHeight, { minWidth: elementWidth, minHeight: elementHeight, maxWidth: elementWidth, maxHeight: elementHeight });

            element.style.left = validated.x + 'px';
            element.style.top = validated.y + 'px';

            updateElementData(element.id, { x: validated.x, y: validated.y });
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

                // Calculate new dimensions based on handle position
                if (position.includes('e')) {
                    newWidth = startWidth + dx;
                }
                if (position.includes('w')) {
                    newWidth = startWidth - dx;
                    newLeft = startLeft + startWidth - newWidth;
                }
                if (position.includes('s')) {
                    newHeight = startHeight + dy;
                }
                if (position.includes('n')) {
                    newHeight = startHeight - dy;
                    newTop = startTop + startHeight - newHeight;
                }

                // Clamp dimensions to element type constraints
                newWidth = clampValue(newWidth, config.minWidth, config.maxWidth);
                newHeight = clampValue(newHeight, config.minHeight, config.maxHeight);

                // Also clamp to canvas size
                newWidth = Math.min(newWidth, canvasWidth);
                newHeight = Math.min(newHeight, canvasHeight);

                // Recalculate position after dimension clamping
                if (position.includes('w')) {
                    newLeft = startLeft + startWidth - newWidth;
                }
                if (position.includes('n')) {
                    newTop = startTop + startHeight - newHeight;
                }

                // Apply grid snapping to dimensions if enabled
                if (snapToGrid) {
                    const oldWidth = newWidth;
                    const oldHeight = newHeight;
                    newWidth = snapValue(newWidth);
                    newHeight = snapValue(newHeight);

                    // Ensure minimum dimensions after snapping
                    newWidth = Math.max(config.minWidth, newWidth);
                    newHeight = Math.max(config.minHeight, newHeight);

                    // Recalculate position if dimensions changed due to snapping
                    if (position.includes('w')) {
                        newLeft = startLeft + startWidth - newWidth;
                    }
                    if (position.includes('n')) {
                        newTop = startTop + startHeight - newHeight;
                    }
                }

                // Boundary constraints - keep element within canvas
                // Left edge
                if (newLeft < 0) {
                    newLeft = 0;
                    // When resizing from left, if we hit the boundary, we can't reduce width further
                    if (position.includes('w')) {
                        newWidth = startLeft + startWidth;
                    }
                }

                // Top edge
                if (newTop < 0) {
                    newTop = 0;
                    // When resizing from top, if we hit the boundary, we can't reduce height further
                    if (position.includes('n')) {
                        newHeight = startTop + startHeight;
                    }
                }

                // Right edge
                if (newLeft + newWidth > canvasWidth) {
                    if (position.includes('e')) {
                        newWidth = canvasWidth - newLeft;
                    } else {
                        newLeft = canvasWidth - newWidth;
                    }
                }

                // Bottom edge
                if (newTop + newHeight > canvasHeight) {
                    if (position.includes('s')) {
                        newHeight = canvasHeight - newTop;
                    } else {
                        newTop = canvasHeight - newHeight;
                    }
                }

                // Apply grid snapping to position if enabled
                if (snapToGrid) {
                    newLeft = snapValue(newLeft);
                    newTop = snapValue(newTop);

                    // Re-check boundaries after position snapping
                    if (newLeft < 0) newLeft = 0;
                    if (newTop < 0) newTop = 0;
                    if (newLeft + newWidth > canvasWidth) newLeft = canvasWidth - newWidth;
                    if (newTop + newHeight > canvasHeight) newTop = canvasHeight - newHeight;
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
        const value = parseNumber(e.target.value, 0);
        const elementWidth = parseInt(element.style.width);
        const elementHeight = parseInt(element.style.height);

        // Use shared validation - don't snap for manual property input
        const validated = applyGridAndBoundary(value, parseInt(element.style.top), elementWidth, elementHeight, { minWidth: elementWidth, minHeight: elementHeight, maxWidth: elementWidth, maxHeight: elementHeight }, false);

        e.target.value = validated.x;
        element.style.left = validated.x + 'px';
        updateElementData(element.id, { x: validated.x });
    });
    document.getElementById('propY').addEventListener('change', (e) => {
        const value = parseNumber(e.target.value, 0);
        const elementWidth = parseInt(element.style.width);
        const elementHeight = parseInt(element.style.height);

        // Use shared validation - don't snap for manual property input
        const validated = applyGridAndBoundary(parseInt(element.style.left), value, elementWidth, elementHeight, { minWidth: elementWidth, minHeight: elementHeight, maxWidth: elementWidth, maxHeight: elementHeight }, false);

        e.target.value = validated.y;
        element.style.top = validated.y + 'px';
        updateElementData(element.id, { y: validated.y });
    });
    document.getElementById('propWidth').addEventListener('change', (e) => {
        const value = parseNumber(e.target.value, config.defaultWidth);

        // Use shared validation - don't snap for manual property input
        const validated = applyGridAndBoundary(parseInt(element.style.left), parseInt(element.style.top), value, parseInt(element.style.height), config, false);

        e.target.value = validated.width;
        element.style.width = validated.width + 'px';

        // Update position if it changed
        if (validated.x !== parseInt(element.style.left)) {
            element.style.left = validated.x + 'px';
            document.getElementById('propX').value = validated.x;
            updateElementData(element.id, { width: validated.width, x: validated.x });
        } else {
            updateElementData(element.id, { width: validated.width });
        }
    });
    document.getElementById('propHeight').addEventListener('change', (e) => {
        const value = parseNumber(e.target.value, config.defaultHeight);

        // Use shared validation - don't snap for manual property input
        const validated = applyGridAndBoundary(parseInt(element.style.left), parseInt(element.style.top), parseInt(element.style.width), value, config, false);

        e.target.value = validated.height;
        element.style.height = validated.height + 'px';

        // Update position if it changed
        if (validated.y !== parseInt(element.style.top)) {
            element.style.top = validated.y + 'px';
            document.getElementById('propY').value = validated.y;
            updateElementData(element.id, { height: validated.height, y: validated.y });
        } else {
            updateElementData(element.id, { height: validated.height });
        }
    });
    document.getElementById('propZIndex').addEventListener('change', (e) => {
        const value = parseNumber(e.target.value, 1);
        element.style.zIndex = value;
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
    const newWidth = parseNumber(document.getElementById('canvasWidth').value, 1920);
    const newHeight = parseNumber(document.getElementById('canvasHeight').value, 1080);

    // Validate canvas dimensions (minimum reasonable sizes)
    canvasWidth = Math.max(800, Math.min(newWidth, 10000));
    canvasHeight = Math.max(600, Math.min(newHeight, 10000));

    canvas.style.width = canvasWidth + 'px';
    canvas.style.height = canvasHeight + 'px';
    canvasSizeInfo.textContent = `${canvasWidth} x ${canvasHeight}`;

    // Update input fields with validated values
    document.getElementById('canvasWidth').value = canvasWidth;
    document.getElementById('canvasHeight').value = canvasHeight;

    // Validate and reposition all existing elements to fit within new canvas
    elements.forEach(el => {
        const element = document.getElementById(el.id);
        if (element) {
            const config = elementTypes[el.type];
            const validated = applyGridAndBoundary(el.x, el.y, el.width, el.height, config, false);

            element.style.left = validated.x + 'px';
            element.style.top = validated.y + 'px';
            element.style.width = validated.width + 'px';
            element.style.height = validated.height + 'px';

            // Update element data
            updateElementData(el.id, {
                x: validated.x,
                y: validated.y,
                width: validated.width,
                height: validated.height
            });
        }
    });

    // Refresh properties panel if an element is selected
    if (selectedElement) {
        showProperties(selectedElement);
    }

    // Re-fit zoom to new canvas size
    autoFitZoom();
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

async function loadLayout(layout) {
    const name = typeof layout === 'string' ? layout : layout.name;
    try {
        const response = await fetch(`/api/admin/layout-editor?name=${encodeURIComponent(name)}`);
        if (!response.ok) {
            alert('Layout not found');
            return;
        }

        const loadedLayout = await response.json();
        if (!loadedLayout || !loadedLayout.elements) {
            alert('Invalid layout data');
            return;
        }
        applyLayout(loadedLayout);
    } catch (error) {
        console.error('Error loading layout:', error);
        alert('Error loading layout');
    }
}

function applyLayout(layout) {
    resetCanvas();

    // Set canvas dimensions
    canvasWidth = layout.canvasWidth || 1920;
    canvasHeight = layout.canvasHeight || 1080;
    canvas.style.width = canvasWidth + 'px';
    canvas.style.height = canvasHeight + 'px';
    document.getElementById('canvasWidth').value = canvasWidth;
    document.getElementById('canvasHeight').value = canvasHeight;
    canvasSizeInfo.textContent = `${canvasWidth} x ${canvasHeight}`;

    // Create elements with their saved dimensions
    layout.elements.forEach(el => {
        if (!elementTypes[el.type]) {
            console.warn(`Unknown element type: ${el.type}`);
            return;
        }

        const config = elementTypes[el.type];

        // Validate loaded dimensions and positions
        const validated = applyGridAndBoundary(el.x, el.y, el.width, el.height, config, false);

        createCanvasElement(el.type, validated.x, validated.y, validated.width, validated.height);
    });

    // Re-fit zoom after loading
    autoFitZoom();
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

        // Get active layout to show indicator
        const activeResponse = await fetch('/api/admin/layout-editor/active');
        const activeLayout = activeResponse.ok ? await activeResponse.json() : null;

        renderSavedLayoutsList(layouts, activeLayout);
    } catch (error) {
        console.error('Error loading layouts list:', error);
    }
}

function renderSavedLayoutsList(layouts, activeLayout = null) {
    if (!layouts || layouts.length === 0) {
        savedLayoutsList.innerHTML = '<p class="empty-state">No saved layouts</p>';
        return;
    }

    savedLayoutsList.replaceChildren(...layouts.map(layout => {
        const item = document.createElement('div');
        item.className = 'saved-item';

        const name = document.createElement('span');
        name.textContent = layout.name;

        // Add Active indicator if this is the active layout
        if (activeLayout && activeLayout.id === layout.id) {
            const activeIndicator = document.createElement('span');
            activeIndicator.className = 'active-indicator';
            activeIndicator.textContent = 'Active';
            name.textContent += ' ';
            name.appendChild(activeIndicator);
        }

        const actions = document.createElement('div');
        actions.className = 'saved-item-actions';

        // Load button
        const loadButton = document.createElement('button');
        loadButton.className = 'btn-load';
        loadButton.textContent = 'Load';
        loadButton.addEventListener('click', () => loadLayout(layout));
        actions.appendChild(loadButton);

        // Apply button (or Applied if already active)
        const applyButton = document.createElement('button');
        if (activeLayout && activeLayout.id === layout.id) {
            applyButton.className = 'btn-applied';
            applyButton.textContent = 'Applied';
            applyButton.disabled = true;
        } else {
            applyButton.className = 'btn-apply';
            applyButton.textContent = 'Apply';
            applyButton.addEventListener('click', () => applyLayoutToDisplay(layout));
        }
        actions.appendChild(applyButton);

        // Update button
        const updateButton = document.createElement('button');
        updateButton.className = 'btn-update';
        updateButton.textContent = 'Update';
        updateButton.addEventListener('click', () => updateLayout(layout));
        actions.appendChild(updateButton);

        // Delete button
        const deleteButton = document.createElement('button');
        deleteButton.className = 'btn-delete';
        deleteButton.textContent = 'Delete';
        deleteButton.addEventListener('click', () => deleteLayout(layout));
        actions.appendChild(deleteButton);

        item.append(name, actions);
        return item;
    }));

    // Add Clear Active Layout button if there is an active layout
    if (activeLayout) {
        const clearButton = document.createElement('button');
        clearButton.className = 'btn-clear-active';
        clearButton.textContent = 'Clear Active Layout';
        clearButton.addEventListener('click', clearActiveLayout);
        savedLayoutsList.appendChild(clearButton);
    }
}

async function deleteLayout(layout) {
    const name = typeof layout === 'string' ? layout : layout.name;
    if (!confirm(`Delete layout "${name}"?`)) return;

    try {
        const response = await fetch(`/api/admin/layout-editor?name=${encodeURIComponent(name)}`, {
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

async function updateLayout(layout) {
    if (!layout || !layout.id) {
        alert('Invalid layout data');
        return;
    }

    if (!confirm(`Update layout "${layout.name}" with current canvas configuration?`)) return;

    const layoutData = {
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
        const response = await fetch(`/api/admin/layout-editor/${layout.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(layoutData)
        });

        if (response.ok) {
            alert('Layout updated successfully!');
            loadSavedLayoutsList();
        } else {
            const errorData = await response.json();
            alert(`Failed to update layout: ${errorData.error || 'Unknown error'}`);
        }
    } catch (error) {
        console.error('Error updating layout:', error);
        alert('Error updating layout');
    }
}

async function applyLayoutToDisplay(layout) {
    if (!layout || !layout.id) {
        alert('Invalid layout data');
        return;
    }

    if (!confirm(`Apply layout "${layout.name}" to /display? This will replace the currently active layout.`)) return;

    try {
        const response = await fetch(`/api/admin/layout-editor/apply/${layout.id}`, {
            method: 'POST'
        });

        if (response.ok) {
            alert('Layout applied successfully! /display will now show this layout.');
            loadSavedLayoutsList();
        } else {
            const errorData = await response.json();
            alert(`Failed to apply layout: ${errorData.error || 'Unknown error'}`);
        }
    } catch (error) {
        console.error('Error applying layout:', error);
        alert('Error applying layout');
    }
}

async function clearActiveLayout() {
    if (!confirm('Clear the active layout? /display will return to its default behaviour.')) return;

    try {
        const response = await fetch('/api/admin/layout-editor/active', {
            method: 'DELETE'
        });

        if (response.ok) {
            alert('Active layout cleared successfully.');
            loadSavedLayoutsList();
        } else {
            const errorData = await response.json();
            alert(`Failed to clear active layout: ${errorData.error || 'Unknown error'}`);
        }
    } catch (error) {
        console.error('Error clearing active layout:', error);
        alert('Error clearing active layout');
    }
}
