// Content Dissolver - Main Content Script
class ContentDissolver {
    constructor() {
        this.isActive = false;
        this.particles = [];
        this.canvas = null;
        this.ctx = null;
        this.animationFrame = null;
        this.targetElement = null;
        this.dissolvedElements = new Set(); // Track dissolved elements
        this.currentHoveredElement = null; // Track currently hovered element
        this.tooltip = null; // Tooltip element
        this.hasShownBanner = false; // Track if banner has been shown this session
        
        this.init();
    }
    
    init() {
        this.createCanvas();
        this.createTooltip();
        this.setupMessageListener();
        this.setupPageRefreshHandler();
        this.clearExistingBanners();
    }
    
    clearExistingBanners() {
        // Clear any leftover notification banners from previous sessions
        const existingBanners = document.querySelectorAll('.dissolver-restore-banner');
        existingBanners.forEach(banner => banner.remove());
    }
    
    createTooltip() {
        this.tooltip = document.createElement('div');
        this.tooltip.className = 'dissolver-hover-tooltip';
        this.tooltip.textContent = 'Click to dissolve';
        this.tooltip.style.display = 'none';
        
        if (document.body) {
            document.body.appendChild(this.tooltip);
        } else {
            document.addEventListener('DOMContentLoaded', () => {
                if (document.body) {
                    document.body.appendChild(this.tooltip);
                }
            });
        }
    }
    
    setupPageRefreshHandler() {
        // Listen for beforeunload to save state
        window.addEventListener('beforeunload', () => {
            // Clear all dissolved elements state on page refresh
            this.dissolvedElements.clear();
        });
        
        // Only reset on actual page load/refresh, not tab switching
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.restoreAllElements();
            });
        }
        
        // Handle actual page refresh/navigation
        window.addEventListener('load', () => {
            // This fires on actual page refresh/navigation
            this.restoreAllElements();
        });
    }
    
    restoreAllElements() {
        // Restore any elements that were dissolved
        this.dissolvedElements.forEach(element => {
            try {
                if (element && element.parentNode) {
                    element.style.display = '';
                    element.style.opacity = '';
                    element.style.transition = '';
                }
            } catch (error) {
                // Element may have been removed from DOM
            }
        });
        
        this.dissolvedElements.clear();
        
        // Clear particles if any
        this.particles = [];
        if (this.canvas) {
            this.canvas.style.display = 'none';
        }
        
        // Reset active state
        this.isActive = false;
        
        // Reset banner flag so it shows again if user starts dissolving in new session
        this.hasShownBanner = false;
        
        // Clear any existing notification banners
        this.clearExistingBanners();
    }
    
    createCanvas() {
        try {
            // Create invisible canvas overlay for particles
            this.canvas = document.createElement('canvas');
            this.canvas.id = 'content-dissolver-canvas';
            this.canvas.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100vw;
                height: 100vh;
                pointer-events: none;
                z-index: 999999;
                display: none;
            `;
            
            // Ensure body exists before appending
            if (document.body) {
                document.body.appendChild(this.canvas);
            } else {
                // Wait for body to be available
                document.addEventListener('DOMContentLoaded', () => {
                    if (document.body) {
                        document.body.appendChild(this.canvas);
                    }
                });
            }
            
            this.ctx = this.canvas.getContext('2d');
            
            if (this.ctx) {
                this.resizeCanvas();
                window.addEventListener('resize', () => this.resizeCanvas());
            } else {
                console.error('Failed to get canvas context');
            }
        } catch (error) {
            console.error('Failed to create canvas:', error);
        }
    }
    
    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    setupMessageListener() {
        try {
            chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
                try {
                    if (request.action === 'toggle') {
                        this.toggle();
                        sendResponse({ active: this.isActive });
                    } else if (request.action === 'getStatus') {
                        sendResponse({ 
                            active: this.isActive, 
                            dissolvedCount: this.dissolvedElements.size 
                        });
                    } else if (request.action === 'restore') {
                        this.restoreAllElements();
                        sendResponse({ success: true, restored: true });
                    }
                } catch (error) {
                    console.error('Error handling message:', error);
                    sendResponse({ error: error.message, active: false });
                }
                return true; // Keep the message channel open
            });
        } catch (error) {
            console.error('Failed to setup message listener:', error);
        }
    }
    
    toggle() {
        this.isActive = !this.isActive;
        
        if (this.isActive) {
            this.activate();
        } else {
            this.deactivate();
        }
    }
    
    activate() {
        document.body.classList.add('dissolver-active');
        document.addEventListener('click', this.handleClick.bind(this), true);
        document.addEventListener('mouseover', this.handleHover.bind(this), true);
        document.addEventListener('mouseout', this.handleMouseOut.bind(this), true);
        document.addEventListener('keydown', this.handleKeydown.bind(this), true);
        
        // No more intrusive notifications - just activate silently
    }
    
    deactivate() {
        document.body.classList.remove('dissolver-active');
        document.removeEventListener('click', this.handleClick.bind(this), true);
        document.removeEventListener('mouseover', this.handleHover.bind(this), true);
        document.removeEventListener('mouseout', this.handleMouseOut.bind(this), true);
        document.removeEventListener('keydown', this.handleKeydown.bind(this), true);
        
        // Clear current hover effect
        if (this.currentHoveredElement) {
            this.currentHoveredElement.classList.remove('dissolver-hover');
            this.currentHoveredElement = null;
        }
        
        // Hide tooltip
        if (this.tooltip) {
            this.tooltip.style.display = 'none';
        }
        
        // Clean up any remaining hover classes
        const hoveredElements = document.querySelectorAll('.dissolver-hover');
        hoveredElements.forEach(el => el.classList.remove('dissolver-hover'));
    }
    
    
    handleHover(event) {
        if (!this.isActive) return;
        
        const element = event.target;
        
        // Skip if hovering over our own UI
        if (!element || 
            element === document.body || 
            element === document.html ||
            element === this.canvas ||
            element === this.tooltip ||
            element.closest('.dissolver-notification') ||
            element.closest('.dissolver-restore-banner')) {
            return;
        }
        
        // If same element, do nothing
        if (element === this.currentHoveredElement) {
            return;
        }
        
        // Clear previous hover effect
        if (this.currentHoveredElement) {
            this.currentHoveredElement.classList.remove('dissolver-hover');
        }
        
        // Set new hovered element
        this.currentHoveredElement = element;
        element.classList.add('dissolver-hover');
        
        // Show tooltip
        if (this.tooltip) {
            this.tooltip.style.display = 'block';
        }
    }
    
    handleMouseOut(event) {
        if (!this.isActive) return;
        
        const element = event.target;
        const relatedTarget = event.relatedTarget;
        
        // Only remove hover if we're actually leaving the element (not moving to child)
        if (element === this.currentHoveredElement && 
            (!relatedTarget || !element.contains(relatedTarget))) {
            
            element.classList.remove('dissolver-hover');
            this.currentHoveredElement = null;
            
            // Hide tooltip
            if (this.tooltip) {
                this.tooltip.style.display = 'none';
            }
        }
    }
    
    handleClick(event) {
        if (!this.isActive) return;
        
        let element = event.target;
        
        // Skip if clicking on our own UI (check BEFORE preventing default)
        if (element.id === 'content-dissolver-canvas' || 
            element.closest('.dissolver-notification') ||
            element.closest('.dissolver-restore-banner') ||
            element.classList.contains('dissolver-close-btn')) {
            return;
        }
        
        // Only prevent default and stop propagation for actual dissolution targets
        event.preventDefault();
        event.stopPropagation();
        
        // For stubborn ads and protected content, try to find the actual container
        if (event.shiftKey) {
            // Shift+click: target parent element instead
            element = element.parentElement || element;
        } else if (event.altKey) {
            // Alt+click: use exact element clicked (no smart targeting)
            // element stays as is
        } else {
            element = this.findBestTargetElement(element);
        }
        
        if (element && element !== document.body && element !== document.html) {
            this.dissolveElement(element);
        }
    }
    
    findBestTargetElement(element) {
        const rect = element.getBoundingClientRect();
        const originalArea = rect.width * rect.height;
        
        let current = element;
        let bestElement = element;
        let maxScore = this.calculateTargetScore(element, originalArea);
        
        // Traverse up the DOM tree to find the best target
        while (current && current !== document.body && current.parentElement) {
            current = current.parentElement;
            const currentRect = current.getBoundingClientRect();
            const currentArea = currentRect.width * currentRect.height;
            
            // Skip if element is invisible or too large
            if (currentArea === 0 || currentArea > window.innerWidth * window.innerHeight * 0.8) {
                break;
            }
            
            const score = this.calculateTargetScore(current, originalArea);
            
            // Use this element if it has a better score
            if (score > maxScore) {
                bestElement = current;
                maxScore = score;
            }
            
            // Stop if we found a clear ad container
            if (this.isLikelyAdContainer(current)) {
                bestElement = current;
                break;
            }
            
            // Stop if element becomes too large (likely main content)
            if (currentArea > window.innerWidth * window.innerHeight * 0.5) {
                break;
            }
        }
        
        return bestElement;
    }
    
    calculateTargetScore(element, originalArea) {
        const rect = element.getBoundingClientRect();
        const area = rect.width * rect.height;
        let score = 0;
        
        // Strong bonus for ad-like containers (only case where we want aggressive targeting)
        if (this.isLikelyAdContainer(element)) {
            score += 100;
        }
        
        // Much smaller bonus for structural elements - be more conservative
        const tagName = element.tagName.toLowerCase();
        const structuralTags = ['article', 'section', 'aside', 'div', 'figure', 'header', 'footer'];
        if (structuralTags.includes(tagName)) {
            score += 5; // Reduced from 20
        }
        
        // Strong penalty for inline elements that are too small - respect user's click
        const inlineElements = ['span', 'a', 'strong', 'em', 'b', 'i', 'small'];
        if (inlineElements.includes(tagName) && area < originalArea * 2) {
            score -= 50; // Increased penalty
        }
        
        // Much more conservative size increase scoring
        const sizeRatio = area / originalArea;
        if (sizeRatio > 2 && sizeRatio < 5) { // Narrower range, higher threshold
            score += Math.min(sizeRatio * 2, 10); // Reduced bonus
        } else if (sizeRatio > 5) {
            score -= 30; // Penalty for large size increases
        }
        
        // Strong penalty for elements that are too wide (likely main content)
        if (rect.width > window.innerWidth * 0.5) { // Even more conservative threshold
            score -= 60; // Increased penalty
        }
        
        // Reduced bonus for container classes
        const className = element.className || '';
        const containerKeywords = ['container', 'wrapper', 'box', 'card', 'item', 'component'];
        if (className && containerKeywords.some(keyword => className.toLowerCase().includes(keyword))) {
            score += 5; // Reduced from 15
        }
        
        // Smaller bonus for visual containers
        const computedStyle = window.getComputedStyle(element);
        if (computedStyle.backgroundColor !== 'rgba(0, 0, 0, 0)' && computedStyle.backgroundColor !== 'transparent') {
            score += 3; // Reduced from 10
        }
        if (computedStyle.border && computedStyle.border !== 'medium none rgb(0, 0, 0)') {
            score += 3; // Reduced from 10
        }
        
        // Penalty for very small original elements - usually user wants exactly what they clicked
        if (originalArea < 1000) { // Very small original click area
            score -= 40;
        }
        
        return score;
    }
    
    isLikelyAdContainer(element) {
        if (!element.className && !element.id) return false;
        
        const identifier = (element.className + ' ' + element.id).toLowerCase();
        
        // Common ad-related class names and IDs
        const adKeywords = [
            'ad', 'ads', 'banner', 'promo', 'sponsor', 'campaign', 
            'marketing', 'advertisement', 'commercial', 'promotion',
            'adsystem', 'adservice', 'adunit', 'adcontainer', 'adbox',
            'google-ads', 'adsense', 'doubleclick', 'outbrain', 'taboola',
            'sidebar-ad', 'header-ad', 'footer-ad', 'inline-ad',
            'popup', 'overlay', 'modal-ad', 'floating-ad'
        ];
        
        return adKeywords.some(keyword => identifier.includes(keyword));
    }
    
    handleKeydown(event) {
        if (!this.isActive) return;
        
        // Press 'A' to automatically find and dissolve ads
        if (event.key.toLowerCase() === 'a') {
            event.preventDefault();
            this.autoDissolveAds();
        }
        
        // Press 'Escape' to deactivate
        if (event.key === 'Escape') {
            event.preventDefault();
            this.toggle();
        }
    }
    
    autoDissolveAds() {
        // Find all likely ad elements on the page
        const allElements = document.querySelectorAll('*');
        const adElements = [];
        
        allElements.forEach(element => {
            if (this.isLikelyAdContainer(element)) {
                const rect = element.getBoundingClientRect();
                // Only include visible elements
                if (rect.width > 10 && rect.height > 10 && rect.top < window.innerHeight && rect.bottom > 0) {
                    adElements.push(element);
                }
            }
        });
        
        // Also look for iframe ads
        const iframes = document.querySelectorAll('iframe');
        iframes.forEach(iframe => {
            const src = iframe.src || '';
            const iframeId = (iframe.id || '').toLowerCase();
            const iframeClass = (iframe.className || '').toLowerCase();
            
            if (src.includes('ads') || src.includes('doubleclick') || src.includes('googlesyndication') ||
                iframeId.includes('ad') || iframeClass.includes('ad')) {
                const rect = iframe.getBoundingClientRect();
                if (rect.width > 10 && rect.height > 10) {
                    adElements.push(iframe);
                }
            }
        });
        
        if (adElements.length > 0) {
            this.showAutoDissolveMessage(adElements.length);
            
            // Dissolve ads with a staggered animation
            adElements.forEach((element, index) => {
                setTimeout(() => {
                    this.dissolveElement(element);
                }, index * 200); // 200ms delay between each ad
            });
        } else {
            this.showNoAdsMessage();
        }
    }
    
    showAutoDissolveMessage(count) {
        const message = document.createElement('div');
        message.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(76, 175, 80, 0.95);
            color: white;
            padding: 20px 30px;
            border-radius: 12px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            font-size: 16px;
            font-weight: 600;
            z-index: 1000001;
            box-shadow: 0 8px 32px rgba(0,0,0,0.3);
            animation: popIn 0.3s ease-out;
        `;
        
        message.innerHTML = `🎯 Dissolving ${count} ads...`;
        message.classList.add('dissolver-notification');
        document.body.appendChild(message);
        
        setTimeout(() => {
            message.remove();
        }, 2000);
    }
    
    showNoAdsMessage() {
        const message = document.createElement('div');
        message.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(255, 193, 7, 0.95);
            color: white;
            padding: 15px 25px;
            border-radius: 8px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            font-size: 14px;
            font-weight: 500;
            z-index: 1000001;
            box-shadow: 0 4px 20px rgba(0,0,0,0.2);
        `;
        
        message.innerHTML = '🤷‍♂️ No ads detected on this page';
        message.classList.add('dissolver-notification');
        document.body.appendChild(message);
        
        setTimeout(() => {
            message.remove();
        }, 1500);
    }
    
    showRestoreBanner() {
        // Only show banner once per session
        if (this.hasShownBanner) return;
        this.hasShownBanner = true;
        
        const banner = document.createElement('div');
        banner.className = 'dissolver-restore-banner';
        banner.style.cssText = `
            position: fixed;
            top: 16px;
            right: 16px;
            background: #1a1a1a;
            color: white;
            padding: 16px 20px;
            font-family: 'Open Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            font-size: 14px;
            font-weight: 500;
            z-index: 1000002;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
            border: 1px solid #555555;
            border-radius: 8px;
            display: flex;
            align-items: flex-start;
            gap: 12px;
            max-width: 320px;
            animation: slideDownRight 0.3s ease-out;
        `;
        
        banner.innerHTML = `
            <div style="width: 16px; height: 16px; margin-top: 1px; flex-shrink: 0; background: #dd4014; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="white">
                    <path d="M12 9c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5-1.5-.67-1.5-1.5S11.17 9 12 9zM12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/>
                </svg>
            </div>
            <div style="flex: 1;">
                <div style="font-weight: 600; margin-bottom: 2px; color: #ffffff;">Content dissolver</div>
                <div style="font-size: 12px; color: #cccccc; line-height: 1.4;">Refresh the page to restore all dissolved content.</div>
            </div>
            <button class="dissolver-close-btn" style="
                background: none;
                border: none;
                color: #cccccc;
                cursor: pointer;
                font-size: 16px;
                padding: 0;
                margin-top: 1px;
                opacity: 0.7;
                transition: opacity 0.2s ease;
                flex-shrink: 0;
            ">×</button>
        `;
        
        // Add close button functionality
        const closeBtn = banner.querySelector('.dissolver-close-btn');
        closeBtn.addEventListener('click', (e) => {
            banner.style.animation = 'slideUpRight 0.3s ease-in forwards';
            setTimeout(() => {
                if (banner.parentElement) {
                    banner.remove();
                }
            }, 300);
        });
        
        // Add hover effect for close button
        closeBtn.addEventListener('mouseenter', () => closeBtn.style.opacity = '1');
        closeBtn.addEventListener('mouseleave', () => closeBtn.style.opacity = '0.7');
        
        // Add banner to DOM first
        document.body.appendChild(banner);
        
        // No auto-dismiss - stays until user action (close button, refresh, or tab close)
    }
    
    dissolveElement(element) {
        // Track this element so it can be restored on refresh
        this.dissolvedElements.add(element);
        
        // Show notification banner on first dissolve
        this.showRestoreBanner();
        
        // Get element position and dimensions
        const rect = element.getBoundingClientRect();
        const scrollX = window.pageXOffset;
        const scrollY = window.pageYOffset;
        
        // Create particles from element
        this.createParticlesFromElement(element, rect, scrollX, scrollY);
        
        // Hide the original element with fade
        element.style.transition = 'opacity 0.5s ease-out';
        element.style.opacity = '0';
        
        setTimeout(() => {
            element.style.display = 'none';
        }, 500);
        
        // Show canvas and start animation
        this.canvas.style.display = 'block';
        this.startParticleAnimation();
    }
    
    createParticlesFromElement(element, rect, scrollX, scrollY) {
        // Calculate particle density based on element size (more particles, but smaller)
        const area = rect.width * rect.height;
        const particleCount = Math.min(Math.max(Math.floor(area / 60), 30), 300);
        
        // Get element's computed style for color
        const computedStyle = window.getComputedStyle(element);
        const bgColor = computedStyle.backgroundColor;
        const textColor = computedStyle.color;
        
        // Create particles
        for (let i = 0; i < particleCount; i++) {
            this.particles.push({
                x: rect.left + Math.random() * rect.width,
                y: rect.top + Math.random() * rect.height,
                vx: (Math.random() - 0.5) * 4,
                vy: Math.random() * -2 - 1,
                size: Math.random() * 1.5 + 0.5,
                color: this.getParticleColor(bgColor, textColor),
                alpha: 1,
                gravity: 0.1,
                bounce: 0.7,
                life: 1
            });
        }
    }
    
    getParticleColor(bgColor, textColor) {
        // Detect page theme to choose contrasting colors
        const pageTheme = this.detectPageTheme();
        
        // Smart color selection based on page theme
        const lightThemeColors = ['#333333', '#444444', '#555555', '#666666']; // Dark particles for light pages
        const darkThemeColors = ['#ffffff', '#f0f0f0', '#e0e0e0', '#d0d0d0'];   // Light particles for dark pages
        
        // Try to use element's actual colors first, but ensure good contrast
        if (bgColor && bgColor !== 'rgba(0, 0, 0, 0)' && bgColor !== 'transparent') {
            const brightness = this.getColorBrightness(bgColor);
            
            // If element color has good contrast with page, use it
            if ((pageTheme === 'dark' && brightness > 128) || (pageTheme === 'light' && brightness < 128)) {
                return bgColor;
            }
        }
        
        if (textColor && textColor !== 'rgba(0, 0, 0, 0)') {
            const brightness = this.getColorBrightness(textColor);
            
            // If text color has good contrast with page, use it
            if ((pageTheme === 'dark' && brightness > 128) || (pageTheme === 'light' && brightness < 128)) {
                return textColor;
            }
        }
        
        // Use theme-appropriate colors
        const colors = pageTheme === 'dark' ? darkThemeColors : lightThemeColors;
        return colors[Math.floor(Math.random() * colors.length)];
    }
    
    detectPageTheme() {
        // Check body background color
        const bodyStyle = window.getComputedStyle(document.body);
        const htmlStyle = window.getComputedStyle(document.documentElement);
        
        const bodyBg = bodyStyle.backgroundColor;
        const htmlBg = htmlStyle.backgroundColor;
        
        // Get the effective background color
        let backgroundColor = bodyBg;
        if (bodyBg === 'rgba(0, 0, 0, 0)' || bodyBg === 'transparent') {
            backgroundColor = htmlBg;
        }
        
        if (backgroundColor === 'rgba(0, 0, 0, 0)' || backgroundColor === 'transparent') {
            backgroundColor = '#ffffff'; // Default to white
        }
        
        const brightness = this.getColorBrightness(backgroundColor);
        return brightness > 128 ? 'light' : 'dark';
    }
    
    getColorBrightness(color) {
        // Convert color to RGB values and calculate perceived brightness
        let r, g, b;
        
        if (color.startsWith('rgb(')) {
            const rgb = color.match(/\d+/g);
            r = parseInt(rgb[0]);
            g = parseInt(rgb[1]);
            b = parseInt(rgb[2]);
        } else if (color.startsWith('rgba(')) {
            const rgba = color.match(/\d+/g);
            r = parseInt(rgba[0]);
            g = parseInt(rgba[1]);
            b = parseInt(rgba[2]);
        } else if (color.startsWith('#')) {
            const hex = color.slice(1);
            r = parseInt(hex.slice(0, 2), 16);
            g = parseInt(hex.slice(2, 4), 16);
            b = parseInt(hex.slice(4, 6), 16);
        } else {
            // Named colors or unsupported format - default to middle brightness
            return 128;
        }
        
        // Calculate perceived brightness using standard formula
        return (r * 0.299 + g * 0.587 + b * 0.114);
    }
    
    startParticleAnimation() {
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
        }
        
        this.animate();
    }
    
    animate() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Update and draw particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            
            // Update physics
            particle.vy += particle.gravity;
            particle.x += particle.vx;
            particle.y += particle.vy;
            
            // Bounce off bottom
            if (particle.y > this.canvas.height - particle.size) {
                particle.y = this.canvas.height - particle.size;
                particle.vy *= -particle.bounce;
                particle.vx *= 0.9; // Friction
            }
            
            // Bounce off sides
            if (particle.x < 0 || particle.x > this.canvas.width) {
                particle.vx *= -particle.bounce;
                particle.x = Math.max(0, Math.min(this.canvas.width, particle.x));
            }
            
            // Fade out (slower fade for smaller particles)
            particle.life -= 0.004;
            particle.alpha = Math.max(0, particle.life);
            
            // Draw particle
            this.ctx.save();
            this.ctx.globalAlpha = particle.alpha;
            this.ctx.fillStyle = particle.color;
            this.ctx.beginPath();
            this.ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();
            
            // Remove dead particles
            if (particle.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
        
        // Continue animation if particles exist
        if (this.particles.length > 0) {
            this.animationFrame = requestAnimationFrame(() => this.animate());
        } else {
            this.canvas.style.display = 'none';
        }
    }
}

// Initialize when page loads
try {
    if (!window.contentDissolver) {
        window.contentDissolver = new ContentDissolver();
        console.log('Content Dissolver initialized successfully');
    }
} catch (error) {
    console.error('Failed to initialize Content Dissolver:', error);
}