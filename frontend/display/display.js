// Combined Display - Pulse & Tree Side-by-Side
// This page uses iframes to load Pulse and Tree components side-by-side
// Each component runs in its own isolated environment to avoid conflicts

document.addEventListener('DOMContentLoaded', () => {
    console.log('Combined Display loaded');

    // Optional: Add communication between panels if needed
    // Currently, each iframe operates independently
    // Future enhancement: postMessage API for cross-frame communication

    // Handle window resize events
    window.addEventListener('resize', () => {
        console.log('Combined display resized');
    });
});
