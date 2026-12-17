// Combined Display - Pulse & Tree Side-by-Side
// This page uses iframes to load Pulse and Tree components side-by-side
// Each component runs in its own isolated environment to avoid conflicts
//
// ZS CHANGE SUMMARY (DONE BY ZS)
// ============================================================
//
// 1. CUSTOM LAYOUT SUPPORT
//    applyCustomLayout()            - Apply layout configuration from URL parameter
//    clearCustomLayout()            - Clear custom layout and revert to default
//    loadActiveLayout()             - Load active layout from backend
//
// 2. ELEMENT POSITIONING
//    positionElement()              - Position an element based on layout config
//
// FIND COMMAND
//    rg -n "ZS CHANGE SUMMARY|DONE BY ZS" frontend backend
// ============================================================

const elementUrls = {
    pulse: '/pulse/pulse.html',
    tree: '/tree/tree.html',
    '3dtree': '/3dTree/3dTree.html',
    pledgeboard: '/pledgeboard/Pledgeboard.html'
};

document.addEventListener('DOMContentLoaded', () => {
    console.log('Combined Display loaded');

    // Check for custom layout in URL parameter (preview mode takes priority)
    const urlParams = new URLSearchParams(window.location.search);
    const layoutParam = urlParams.get('layout');

    if (layoutParam) {
        try {
            const layout = JSON.parse(decodeURIComponent(layoutParam));
            applyCustomLayout(layout);
        } catch (error) {
            console.error('Error parsing layout parameter:', error);
        }
    } else {
        // If no URL parameter, load active layout from backend
        loadActiveLayout();
    }

    // Handle window resize events
    window.addEventListener('resize', () => {
        console.log('Combined display resized');
        // Recalculate scale if custom layout is applied
        if (document.querySelector('.display-container').classList.contains('custom-layout')) {
            applyScaling();
        }
    });
});

function applyCustomLayout(layout) {
    const container = document.querySelector('.display-container');
    if (!container) return;

    // Clear existing panels
    container.innerHTML = '';

    // Add custom layout class
    container.classList.add('custom-layout');

    // Apply canvas size if provided
    if (layout.canvasWidth && layout.canvasHeight) {
        container.style.width = layout.canvasWidth + 'px';
        container.style.height = layout.canvasHeight + 'px';
    }

    // Create elements based on layout configuration
    layout.elements.forEach((element, index) => {
        const panel = document.createElement('div');
        panel.className = 'panel';
        panel.style.left = element.x + 'px';
        panel.style.top = element.y + 'px';
        panel.style.width = element.width + 'px';
        panel.style.height = element.height + 'px';
        panel.style.zIndex = element.zIndex || (index + 1);

        // Set background based on element type
        if (element.type === 'pulse') {
            panel.classList.add('pulse-panel');
        } else if (element.type === 'tree' || element.type === '3dtree') {
            panel.classList.add('tree-panel');
        }

        // Create iframe
        const iframe = document.createElement('iframe');
        iframe.src = elementUrls[element.type] || '/pulse/pulse.html';
        iframe.title = element.type;
        iframe.id = `${element.type}-frame`;

        panel.appendChild(iframe);
        container.appendChild(panel);
    });

    console.log('Custom layout applied:', layout);
    
    // Apply scaling to fit viewport
    applyScaling();
}

function applyScaling() {
    const container = document.querySelector('.display-container');
    if (!container || !container.classList.contains('custom-layout')) return;

    const canvasWidth = parseInt(container.style.width) || 1920;
    const canvasHeight = parseInt(container.style.height) || 1080;
    
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Calculate scale factor to fit canvas within viewport with some padding
    const padding = 40;
    const scaleX = (viewportWidth - padding) / canvasWidth;
    const scaleY = (viewportHeight - padding) / canvasHeight;
    
    // Use the smaller scale to ensure both dimensions fit
    const scale = Math.min(scaleX, scaleY, 1); // Cap at 1 to avoid enlarging smaller canvases

    // Apply scaling transform
    container.style.transform = `scale(${scale})`;
    container.style.transformOrigin = 'center center';
    
    // Center the container
    container.style.position = 'absolute';
    container.style.left = '50%';
    container.style.top = '50%';
    container.style.marginLeft = `-${canvasWidth / 2}px`;
    container.style.marginTop = `-${canvasHeight / 2}px`;

    console.log(`Applied scaling: ${scale.toFixed(3)} (canvas: ${canvasWidth}x${canvasHeight}, viewport: ${viewportWidth}x${viewportHeight})`);
}

function clearCustomLayout() {
    const container = document.querySelector('.display-container');
    if (!container) return;

    container.classList.remove('custom-layout');
    container.style.width = '';
    container.style.height = '';

    // Reload page to restore default layout
    window.location.href = '/display';
}

async function loadActiveLayout() {
    try {
        const response = await fetch('/api/admin/layout-editor/active');
        if (!response.ok) {
            console.error('Failed to fetch active layout');
            return;
        }

        const activeLayout = await response.json();

        if (activeLayout && activeLayout.elements) {
            console.log('Loading active layout:', activeLayout.name);
            applyCustomLayout(activeLayout);
        } else {
            console.log('No active layout set, using default display');
        }
    } catch (error) {
        console.error('Error loading active layout:', error);
    }
}
