// BigQuery Release Pulse Frontend logic
document.addEventListener('DOMContentLoaded', () => {
    // State management
    let state = {
        releases: [],
        filteredReleases: [],
        currentSearch: '',
        currentTypeFilter: 'all',
        currentSort: 'newest', // 'newest' | 'oldest'
        isLoading: false
    };

    // DOM Elements
    const btnRefresh = document.getElementById('btnRefresh');
    const searchInput = document.getElementById('searchInput');
    const btnClearSearch = document.getElementById('btnClearSearch');
    const typeFilters = document.getElementById('typeFilters');
    const btnSortNewest = document.getElementById('sortNewest');
    const btnSortOldest = document.getElementById('sortOldest');
    const timelineFeed = document.getElementById('timelineFeed');
    const timelineSkeleton = document.getElementById('timelineSkeleton');
    const emptyState = document.getElementById('emptyState');
    const btnResetFilters = document.getElementById('btnResetFilters');
    const errorBanner = document.getElementById('errorBanner');
    const btnCloseAlert = document.getElementById('btnCloseAlert');
    const syncStatus = document.getElementById('syncStatus');
    
    // Stats elements
    const statTotalEntries = document.getElementById('statTotalEntries');
    const statTotalItems = document.getElementById('statTotalItems');
    const statLastSync = document.getElementById('statLastSync');
    
    // Modal Elements
    const tweetModal = document.getElementById('tweetModal');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const tweetTextarea = document.getElementById('tweetTextarea');
    const tweetPreviewTime = document.getElementById('tweetPreviewTime');
    const charCount = document.getElementById('charCount');
    const charProgressCircle = document.getElementById('charProgressCircle');
    const btnCopyTweet = document.getElementById('btnCopyTweet');
    const btnPostTweet = document.getElementById('btnPostTweet');
    const toastContainer = document.getElementById('toastContainer');

    // Progress circle constants
    const circleRadius = 10;
    const circleCircumference = 2 * Math.PI * circleRadius;
    if (charProgressCircle) {
        charProgressCircle.style.strokeDasharray = `${circleCircumference} ${circleCircumference}`;
        charProgressCircle.style.strokeDashoffset = circleCircumference;
    }

    // Initialize Lucide icons
    lucide.createIcons();

    // Event Listeners
    btnRefresh.addEventListener('click', () => fetchReleases(true));
    searchInput.addEventListener('input', handleSearch);
    btnClearSearch.addEventListener('click', clearSearch);
    btnResetFilters.addEventListener('click', resetFilters);
    btnCloseAlert.addEventListener('click', () => errorBanner.style.display = 'none');
    
    // Sort Listeners
    btnSortNewest.addEventListener('click', () => setSort('newest'));
    btnSortOldest.addEventListener('click', () => setSort('oldest'));

    // Filter pill listeners
    typeFilters.addEventListener('click', (e) => {
        const pill = e.target.closest('.filter-pill');
        if (!pill) return;
        
        document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        
        state.currentTypeFilter = pill.getAttribute('data-type');
        applyFilters();
    });

    // Close Modal Listeners
    btnCloseModal.addEventListener('click', closeModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeModal();
    });
    
    // Tweet composer input listener
    tweetTextarea.addEventListener('input', updateCharCount);

    // Initial load
    fetchReleases();

    // ----------------------------------------------------
    // API Call & Data Management
    // ----------------------------------------------------
    async function fetchReleases(forceRefresh = false) {
        if (state.isLoading) return;
        
        setLoadingState(true);
        errorBanner.style.display = 'none';
        
        try {
            const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.status === 'warning') {
                showToast(result.message, 'error');
            }
            
            state.releases = result.data;
            updateSyncTime();
            updateStatsCounts();
            applyFilters();
            
            if (forceRefresh) {
                showToast('Release notes successfully refreshed!', 'success');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            errorBanner.style.display = 'flex';
            errorBanner.querySelector('.alert-message').textContent = `Error loading updates: ${error.message}`;
            showToast('Failed to fetch release notes.', 'error');
            
            // Toggle offline status
            syncStatus.querySelector('.status-dot').className = 'status-dot orange';
            syncStatus.querySelector('.status-text').textContent = 'Sync Issue';
        } finally {
            setLoadingState(false);
        }
    }

    function setLoadingState(loading) {
        state.isLoading = loading;
        if (loading) {
            btnRefresh.classList.add('loading');
            btnRefresh.disabled = true;
            timelineSkeleton.style.display = 'flex';
            timelineFeed.style.display = 'none';
            emptyState.style.display = 'none';
        } else {
            btnRefresh.classList.remove('loading');
            btnRefresh.disabled = false;
            timelineSkeleton.style.display = 'none';
            timelineFeed.style.display = 'block';
        }
    }

    function updateSyncTime() {
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        statLastSync.textContent = timeStr;
        
        // Reset status
        syncStatus.querySelector('.status-dot').className = 'status-dot green';
        syncStatus.querySelector('.status-text').textContent = 'Connected';
    }

    function updateStatsCounts() {
        // Calculate types count based on ALL fetched releases
        const counts = {
            Feature: 0,
            Announcement: 0,
            Issue: 0,
            Deprecation: 0,
            General: 0
        };

        let totalItems = 0;
        state.releases.forEach(entry => {
            entry.items.forEach(item => {
                const type = item.type;
                if (counts[type] !== undefined) {
                    counts[type]++;
                } else {
                    counts.General++;
                }
                totalItems++;
            });
        });

        // Set sidebar badge counts
        Object.keys(counts).forEach(type => {
            const countEl = document.getElementById(`count-${type}`);
            if (countEl) countEl.textContent = counts[type];
        });

        statTotalEntries.textContent = state.releases.length;
        statTotalItems.textContent = totalItems;
    }

    // ----------------------------------------------------
    // Filter & Sort Logic
    // ----------------------------------------------------
    function handleSearch(e) {
        state.currentSearch = e.target.value.toLowerCase().trim();
        btnClearSearch.style.display = state.currentSearch ? 'block' : 'none';
        applyFilters();
    }

    function clearSearch() {
        searchInput.value = '';
        state.currentSearch = '';
        btnClearSearch.style.display = 'none';
        applyFilters();
    }

    function resetFilters() {
        clearSearch();
        state.currentTypeFilter = 'all';
        
        // Reset pills UI
        document.querySelectorAll('.filter-pill').forEach(p => {
            if (p.getAttribute('data-type') === 'all') {
                p.classList.add('active');
            } else {
                p.classList.remove('active');
            }
        });
        
        applyFilters();
    }

    function setSort(direction) {
        if (state.currentSort === direction) return;
        
        state.currentSort = direction;
        btnSortNewest.classList.toggle('active', direction === 'newest');
        btnSortOldest.classList.toggle('active', direction === 'oldest');
        
        applyFilters();
    }

    function applyFilters() {
        // Filter elements
        let filtered = [];

        state.releases.forEach(entry => {
            // Filter individual items inside each day's entry
            const matchingItems = entry.items.filter(item => {
                // 1. Type Filter
                if (state.currentTypeFilter !== 'all') {
                    if (state.currentTypeFilter !== item.type) return false;
                }

                // 2. Text Search
                if (state.currentSearch) {
                    const text = stripHtml(item.body).toLowerCase();
                    const type = item.type.toLowerCase();
                    const date = entry.date.toLowerCase();
                    
                    const matchesKeyword = text.includes(state.currentSearch) || 
                                           type.includes(state.currentSearch) || 
                                           date.includes(state.currentSearch);
                    if (!matchesKeyword) return false;
                }

                return true;
            });

            if (matchingItems.length > 0) {
                // Clone the entry and overwrite items with filtered subset
                filtered.push({
                    ...entry,
                    items: matchingItems
                });
            }
        });

        // Sort releases
        filtered.sort((a, b) => {
            const dateA = new Date(a.updated || a.date);
            const dateB = new Date(b.updated || b.date);
            return state.currentSort === 'newest' ? dateB - dateA : dateA - dateB;
        });

        state.filteredReleases = filtered;
        renderFeed();
    }

    // Helper to strip HTML tags
    function stripHtml(html) {
        let tmp = document.createElement("DIV");
        tmp.innerHTML = html;
        return tmp.textContent || tmp.innerText || "";
    }

    // Helper to map category names to icons
    function getCategoryIcon(type) {
        switch (type) {
            case 'Feature': return 'sparkles';
            case 'Announcement': return 'megaphone';
            case 'Issue': return 'alert-triangle';
            case 'Deprecation': return 'trash-2';
            default: return 'info';
        }
    }

    // ----------------------------------------------------
    // Rendering Feed UI
    // ----------------------------------------------------
    function renderFeed() {
        timelineFeed.innerHTML = '';
        
        if (state.filteredReleases.length === 0) {
            emptyState.style.display = 'block';
            timelineFeed.style.display = 'none';
            return;
        }

        emptyState.style.display = 'none';
        timelineFeed.style.display = 'block';

        state.filteredReleases.forEach((entry, entryIndex) => {
            const daySection = document.createElement('section');
            daySection.className = 'timeline-day';

            // Create date header
            const dateMarker = document.createElement('div');
            dateMarker.className = 'timeline-date-marker';
            
            const dot = document.createElement('div');
            dot.className = 'timeline-dot';
            
            const dateText = document.createElement('div');
            dateText.className = 'timeline-date-text';
            dateText.textContent = entry.date;

            dateMarker.appendChild(dot);
            dateMarker.appendChild(dateText);
            daySection.appendChild(dateMarker);

            // Container for day cards
            const itemsContainer = document.createElement('div');
            itemsContainer.className = 'day-items';

            // Render cards for each release item in this day
            entry.items.forEach((item, itemIndex) => {
                const card = document.createElement('div');
                const lowerType = (item.type || 'general').toLowerCase();
                card.className = `release-card type-${lowerType}`;

                // Card header
                const cardHeader = document.createElement('div');
                cardHeader.className = 'card-header';

                const badge = document.createElement('span');
                badge.className = 'badge-type';
                const iconName = getCategoryIcon(item.type);
                badge.innerHTML = `<i data-lucide="${iconName}"></i> ${item.type}`;

                const cardActions = document.createElement('div');
                cardActions.className = 'card-actions';

                // Official Link Button
                const btnLink = document.createElement('a');
                btnLink.className = 'btn-card-action btn-source';
                btnLink.href = entry.link;
                btnLink.target = '_blank';
                btnLink.title = 'View Official Release Notes';
                btnLink.innerHTML = `<i data-lucide="external-link"></i>`;

                // Tweet Button
                const btnTweet = document.createElement('button');
                btnTweet.className = 'btn-card-action btn-tweet';
                btnTweet.title = 'Share Update on X (Twitter)';
                btnTweet.innerHTML = `<i data-lucide="twitter"></i>`;
                
                // Add click listener for sharing
                btnTweet.addEventListener('click', () => {
                    openTweetComposer(entry.date, item, entry.link);
                });

                cardActions.appendChild(btnLink);
                cardActions.appendChild(btnTweet);

                cardHeader.appendChild(badge);
                cardHeader.appendChild(cardActions);
                card.appendChild(cardHeader);

                // Card body
                const cardBody = document.createElement('div');
                cardBody.className = 'card-body';
                cardBody.innerHTML = item.body;
                card.appendChild(cardBody);

                itemsContainer.appendChild(card);
            });

            daySection.appendChild(itemsContainer);
            timelineFeed.appendChild(daySection);
        });

        // Re-bind Lucide icons since we dynamically injected templates
        lucide.createIcons();
    }

    // ----------------------------------------------------
    // Tweet Composer Modal & Sharing
    // ----------------------------------------------------
    let currentTweetData = null;

    function openTweetComposer(date, item, link) {
        currentTweetData = { date, item, link };
        
        // Generate pre-populated text
        const cleanBody = stripHtml(item.body);
        const prefix = `📢 BigQuery ${item.type} (${date}):\n`;
        const suffix = `\n\nRead more: ${link}\n#BigQuery #GCP`;
        
        // Max text size before suffix
        const maxContentLen = 280 - prefix.length - suffix.length;
        let bodyText = cleanBody;
        if (bodyText.length > maxContentLen) {
            bodyText = bodyText.substring(0, maxContentLen - 3) + '...';
        }
        
        const fullTweetText = `${prefix}${bodyText}${suffix}`;
        
        // Update Composer UI
        tweetTextarea.value = fullTweetText;
        
        const now = new Date();
        const timeOptions = { hour: '2-digit', minute: '2-digit', hour12: true };
        const dateOptions = { month: 'short', day: '2-digit', year: 'numeric' };
        tweetPreviewTime.textContent = `${now.toLocaleTimeString([], timeOptions)} · ${now.toLocaleDateString([], dateOptions)}`;
        
        updateCharCount();
        
        // Show Modal
        tweetModal.classList.add('active');
        tweetTextarea.focus();
    }

    function closeModal() {
        tweetModal.classList.remove('active');
        currentTweetData = null;
    }

    function updateCharCount() {
        const length = tweetTextarea.value.length;
        charCount.textContent = length;

        // Toggle error state if character limit is exceeded
        const isOverLimit = length > 280;
        charCount.parentElement.classList.toggle('over-limit', isOverLimit);
        btnPostTweet.disabled = isOverLimit;
        
        // Update circular indicator
        if (charProgressCircle) {
            const percentage = Math.min(length / 280, 1);
            const offset = circleCircumference - (percentage * circleCircumference);
            charProgressCircle.style.strokeDashoffset = offset;
            
            // Adjust circle color based on state
            if (isOverLimit) {
                charProgressCircle.style.stroke = 'var(--accent-rose)';
            } else if (length >= 260) {
                charProgressCircle.style.stroke = 'var(--accent-amber)';
            } else {
                charProgressCircle.style.stroke = 'var(--accent-indigo)';
            }
        }
    }

    // Action 1: Copy Tweet Text
    btnCopyTweet.addEventListener('click', () => {
        navigator.clipboard.writeText(tweetTextarea.value)
            .then(() => {
                showToast('Tweet text copied to clipboard!', 'success');
                // Temporary button UI feedback
                const copyIcon = btnCopyTweet.querySelector('i');
                const copySpan = btnCopyTweet.querySelector('span');
                
                btnCopyTweet.style.borderColor = 'var(--accent-teal)';
                copySpan.textContent = 'Copied!';
                copyIcon.setAttribute('data-lucide', 'check');
                lucide.createIcons();
                
                setTimeout(() => {
                    btnCopyTweet.style.borderColor = '';
                    copySpan.textContent = 'Copy Text';
                    copyIcon.setAttribute('data-lucide', 'copy');
                    lucide.createIcons();
                }, 2000);
            })
            .catch(err => {
                console.error('Could not copy text: ', err);
                showToast('Failed to copy text.', 'error');
            });
    });

    // Action 2: Open Twitter share intent
    btnPostTweet.addEventListener('click', () => {
        const text = encodeURIComponent(tweetTextarea.value);
        const url = `https://twitter.com/intent/tweet?text=${text}`;
        window.open(url, '_blank', 'width=550,height=420');
        closeModal();
    });

    // ----------------------------------------------------
    // Toast Notification System
    // ----------------------------------------------------
    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        const iconName = type === 'success' ? 'check-circle-2' : 'alert-circle';
        toast.innerHTML = `
            <i data-lucide="${iconName}"></i>
            <span class="toast-message">${message}</span>
        `;
        
        toastContainer.appendChild(toast);
        lucide.createIcons();
        
        // Trigger reflow for slide in
        setTimeout(() => toast.classList.add('show'), 10);
        
        // Auto remove
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 400);
        }, 4000);
    }
});
