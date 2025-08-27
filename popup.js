document.addEventListener('DOMContentLoaded', async () => {
    const toggleBtn = document.getElementById('toggleBtn');
    
    // Get current tab and check if dissolver is active
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Check if content dissolver is currently active on this tab
    let isActive = false;
    try {
        const response = await chrome.tabs.sendMessage(tab.id, { action: 'getStatus' });
        isActive = response?.active || false;
    } catch (error) {
        // Content script may not be loaded yet
        isActive = false;
    }
    
    updateButtonState(isActive);
    
    toggleBtn.addEventListener('click', async (e) => {
        // Check if we can inject into this tab
        if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://') || tab.url.startsWith('edge://') || tab.url.startsWith('about:')) {
            toggleBtn.textContent = 'Cannot run on this page';
            toggleBtn.className = 'toggle-btn inactive';
            setTimeout(() => {
                toggleBtn.textContent = 'Dissolver: OFF';
            }, 2000);
            return;
        }
        
        try {
            const response = await chrome.tabs.sendMessage(tab.id, { 
                action: 'toggle'
            });
            
            updateButtonState(response.active);
            
            // Auto-close popup when dissolver is turned ON
            if (response.active) {
                setTimeout(() => {
                    window.close();
                }, 300); // Small delay to show the state change
            }
        } catch (error) {
            console.error('Error toggling dissolver:', error);
            // Inject content script if it's not loaded
            try {
                // Double-check URL before injection
                if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://') || tab.url.startsWith('edge://') || tab.url.startsWith('about:')) {
                    throw new Error('Cannot inject into protected pages');
                }
                
                await chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    files: ['content.js']
                });
                
                // Wait a moment for script to initialize
                await new Promise(resolve => setTimeout(resolve, 100));
                
                // Try again after injecting
                const response = await chrome.tabs.sendMessage(tab.id, { 
                    action: 'toggle'
                });
                
                updateButtonState(response?.active || false);
                
                // Auto-close popup when dissolver is turned ON (injection path)
                if (response?.active) {
                    setTimeout(() => {
                        window.close();
                    }, 300);
                }
            } catch (injectionError) {
                console.error('Failed to inject content script:', injectionError);
                // Show appropriate error message
                if (injectionError.message.includes('protected pages') || injectionError.message.includes('chrome://')) {
                    toggleBtn.textContent = 'Cannot run on this page';
                } else {
                    toggleBtn.textContent = 'Extension Error';
                }
                toggleBtn.className = 'toggle-btn inactive';
                setTimeout(() => {
                    toggleBtn.textContent = 'Dissolver: OFF';
                }, 2000);
            }
        }
    });
    
    function updateButtonState(active) {
        if (active) {
            toggleBtn.textContent = 'Dissolver: ON';
            toggleBtn.className = 'toggle-btn active';
        } else {
            toggleBtn.textContent = 'Dissolver: OFF';
            toggleBtn.className = 'toggle-btn inactive';
        }
    }
    
});