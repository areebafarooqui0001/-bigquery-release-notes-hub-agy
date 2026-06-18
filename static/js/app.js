/**
 * BigQuery Release Hub - Frontend Controller
 */

document.addEventListener('DOMContentLoaded', () => {
  // Application State
  let releaseNotes = []; // Raw parsed sub-updates list
  let selectedUpdateId = null;
  let currentFilter = 'all';
  let searchQuery = '';

  // DOM Elements
  const refreshBtn = document.getElementById('refresh-btn');
  const retryBtn = document.getElementById('retry-btn');
  const searchInput = document.getElementById('search-input');
  const searchClearBtn = document.getElementById('search-clear-btn');
  const filterPills = document.querySelectorAll('.filter-pill');
  const lastUpdatedTime = document.getElementById('last-updated-time');
  const clearFiltersBtn = document.getElementById('clear-filters-btn');

  // State Views
  const loaderState = document.getElementById('feed-loader');
  const emptyState = document.getElementById('feed-empty');
  const errorState = document.getElementById('feed-error');
  const releasesGrid = document.getElementById('releases-grid');

  // Metrics Count Elements
  const countAll = document.getElementById('count-all');
  const countFeatures = document.getElementById('count-features');
  const countIssues = document.getElementById('count-issues');
  const countAnnouncements = document.getElementById('count-announcements');

  // Tweet Drawer Elements
  const tweetDrawer = document.getElementById('tweet-drawer');
  const feedLayout = document.querySelector('.feed-layout');
  const closeDrawerBtn = document.getElementById('close-drawer-btn');
  const previewTypeBadge = document.getElementById('preview-type-badge');
  const previewDateText = document.getElementById('preview-date-text');
  const previewHtmlContent = document.getElementById('preview-html-content');
  const tweetTextarea = document.getElementById('tweet-textarea');
  const regenerateTweetBtn = document.getElementById('regenerate-tweet-btn');
  const charCounter = document.getElementById('char-counter');
  const charWarning = document.getElementById('char-warning');
  const charProgressRing = document.getElementById('char-progress-ring');
  const copyTweetBtn = document.getElementById('copy-tweet-btn');
  const copyBtnText = document.getElementById('copy-btn-text');
  const sendTweetBtn = document.getElementById('send-tweet-btn');
  const hashtagPills = document.querySelectorAll('.hashtag-pill');

  // ----------------------------------------------------
  // 1. DATA FETCHING & PARSING
  // ----------------------------------------------------

  /**
   * Fetches releases from Flask API
   */
  async function fetchReleases(forceRefresh = false) {
    showLoadingState();
    
    // Toggle button state
    refreshBtn.disabled = true;
    refreshBtn.querySelector('.spinner').classList.remove('hidden');
    refreshBtn.querySelector('.btn-icon').classList.add('hidden');
    refreshBtn.querySelector('.btn-text').textContent = 'Refreshing...';

    const url = forceRefresh ? '/api/releases/refresh' : '/api/releases';
    
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      
      const data = await response.json();
      if (data.status === 'error') throw new Error(data.message);

      lastUpdatedTime.textContent = data.last_updated;
      
      // Parse feed items (split entries into sub-updates by H3)
      releaseNotes = processRawEntries(data.releases);
      
      // Render
      updateMetrics();
      renderFeed();
      
      // Reset selected item if it no longer exists
      if (selectedUpdateId && !releaseNotes.some(n => n.id === selectedUpdateId)) {
        deselectCard();
      } else if (selectedUpdateId) {
        // Update details in drawer if selected card content changed
        const activeItem = releaseNotes.find(n => n.id === selectedUpdateId);
        if (activeItem) updateDrawerContent(activeItem);
      }

    } catch (error) {
      console.error("Failed to load release notes:", error);
      showErrorState(error.message);
    } finally {
      // Restore button state
      refreshBtn.disabled = false;
      refreshBtn.querySelector('.spinner').classList.add('hidden');
      refreshBtn.querySelector('.btn-icon').classList.remove('hidden');
      refreshBtn.querySelector('.btn-text').textContent = 'Refresh';
    }
  }

  /**
   * Splits parent Atom entries into granular sub-updates by matching H3 tags
   */
  function processRawEntries(entries) {
    let allSubUpdates = [];
    const parser = new DOMParser();

    entries.forEach(entry => {
      const doc = parser.parseFromString(entry.content, 'text/html');
      const children = Array.from(doc.body.children);
      
      if (children.length === 0) {
        // Fallback if content is not HTML or has no elements
        allSubUpdates.push({
          id: `${entry.id}_0`,
          date: entry.title,
          type: 'General',
          html: entry.content || '<p>No details provided.</p>',
          sourceLink: entry.link
        });
        return;
      }

      let currentType = '';
      let currentElements = [];
      let subIndex = 0;

      children.forEach(child => {
        if (child.tagName === 'H3') {
          // If we have collected elements from a previous header, package them
          if (currentElements.length > 0) {
            allSubUpdates.push({
              id: `${entry.id}_sub_${subIndex++}`,
              date: entry.title,
              type: currentType || 'General',
              html: currentElements.map(el => el.outerHTML).join(''),
              sourceLink: entry.link
            });
            currentElements = [];
          }
          currentType = child.textContent.trim();
        } else {
          currentElements.push(child);
        }
      });

      // Package final elements
      if (currentElements.length > 0 || allSubUpdates.length === 0) {
        allSubUpdates.push({
          id: `${entry.id}_sub_${subIndex++}`,
          date: entry.title,
          type: currentType || 'General',
          html: currentElements.map(el => el.outerHTML).join('') || entry.content,
          sourceLink: entry.link
        });
      }
    });

    return allSubUpdates;
  }

  // ----------------------------------------------------
  // 2. METRICS & COUNTS
  // ----------------------------------------------------

  function updateMetrics() {
    let countFeaturesVal = 0;
    let countIssuesVal = 0;
    let countAnnouncementsVal = 0;

    releaseNotes.forEach(item => {
      const type = item.type.toLowerCase();
      if (type === 'feature') {
        countFeaturesVal++;
      } else if (type === 'issue' || type === 'breaking') {
        countIssuesVal++;
      } else {
        // Change, Announcement, General, etc.
        countAnnouncementsVal++;
      }
    });

    countAll.textContent = releaseNotes.length;
    countFeatures.textContent = countFeaturesVal;
    countIssues.textContent = countIssuesVal;
    countAnnouncements.textContent = countAnnouncementsVal;
  }

  // ----------------------------------------------------
  // 3. UI STATE HANDLING
  // ----------------------------------------------------

  function showLoadingState() {
    loaderState.classList.remove('hidden');
    emptyState.classList.add('hidden');
    errorState.classList.add('hidden');
    releasesGrid.classList.add('hidden');
  }

  function showErrorState(errorMsg) {
    loaderState.classList.add('hidden');
    emptyState.classList.add('hidden');
    errorState.classList.remove('hidden');
    releasesGrid.classList.add('hidden');
    document.getElementById('error-message-detail').textContent = errorMsg;
  }

  function showEmptyState() {
    loaderState.classList.add('hidden');
    emptyState.classList.remove('hidden');
    errorState.classList.add('hidden');
    releasesGrid.classList.add('hidden');
  }

  function showGridState() {
    loaderState.classList.add('hidden');
    emptyState.classList.add('hidden');
    errorState.classList.add('hidden');
    releasesGrid.classList.remove('hidden');
  }

  // ----------------------------------------------------
  // 4. RENDERING & FILTERING
  // ----------------------------------------------------

  function renderFeed() {
    const filteredNotes = getFilteredAndSearchedNotes();

    if (filteredNotes.length === 0) {
      showEmptyState();
      return;
    }

    showGridState();
    releasesGrid.innerHTML = '';

    filteredNotes.forEach(item => {
      const isSelected = item.id === selectedUpdateId;
      const card = document.createElement('div');
      card.className = `release-card ${isSelected ? 'selected' : ''}`;
      card.dataset.id = item.id;
      
      const typeClass = `badge-${item.type.toLowerCase()}`;
      
      card.innerHTML = `
        <div class="card-top">
          <div class="badge-group">
            <span class="type-badge ${typeClass}">${item.type}</span>
          </div>
          <span class="card-date">${item.date}</span>
        </div>
        <div class="card-content">
          ${item.html}
        </div>
        <div class="card-footer">
          <span class="tweet-select-label">
            <span class="custom-checkbox">
              <svg class="checkbox-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </span>
            Select to Tweet
          </span>
          ${item.sourceLink ? `
            <a href="${item.sourceLink}" class="source-link-action" target="_blank" rel="noopener" onclick="event.stopPropagation();">
              View Docs
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>
              </svg>
            </a>
          ` : ''}
        </div>
      `;

      // Card selection toggle click handler
      card.addEventListener('click', () => handleCardSelection(item));
      
      releasesGrid.appendChild(card);
    });
  }

  function getFilteredAndSearchedNotes() {
    return releaseNotes.filter(item => {
      // 1. Filter Category
      const itemType = item.type.toLowerCase();
      if (currentFilter !== 'all' && itemType !== currentFilter) {
        return false;
      }

      // 2. Keyword Search
      if (searchQuery.trim() !== '') {
        const textContent = stripHtml(item.html).toLowerCase();
        const searchLower = searchQuery.toLowerCase();
        const typeLower = item.type.toLowerCase();
        const dateLower = item.date.toLowerCase();

        return textContent.includes(searchLower) || 
               typeLower.includes(searchLower) || 
               dateLower.includes(searchLower);
      }

      return true;
    });
  }

  // Utility to extract raw text from HTML
  function stripHtml(html) {
    const tmp = document.createElement("DIV");
    tmp.innerHTML = html;
    // Handle list item spacings
    const lis = tmp.querySelectorAll('li');
    lis.forEach(li => {
      li.textContent = `• ${li.textContent} `;
    });
    return tmp.textContent || tmp.innerText || "";
  }

  // ----------------------------------------------------
  // 5. SELECTION & TWEET DRAWER MANAGEMENT
  // ----------------------------------------------------

  function handleCardSelection(item) {
    if (selectedUpdateId === item.id) {
      // Toggle off
      deselectCard();
    } else {
      // Select new
      selectedUpdateId = item.id;
      
      // Update UI active states
      document.querySelectorAll('.release-card').forEach(card => {
        if (card.dataset.id === item.id) {
          card.classList.add('selected');
        } else {
          card.classList.remove('selected');
        }
      });
      
      updateDrawerContent(item);
      openDrawer();
    }
  }

  function deselectCard() {
    selectedUpdateId = null;
    document.querySelectorAll('.release-card').forEach(card => {
      card.classList.remove('selected');
    });
    closeDrawer();
  }

  function openDrawer() {
    tweetDrawer.classList.add('open');
    feedLayout.classList.add('composer-open');
  }

  function closeDrawer() {
    tweetDrawer.classList.remove('open');
    feedLayout.classList.remove('composer-open');
  }

  function updateDrawerContent(item) {
    // Badges layout
    previewTypeBadge.textContent = item.type;
    previewTypeBadge.className = `preview-badge badge-${item.type.toLowerCase()}`;
    previewDateText.textContent = item.date;
    previewHtmlContent.innerHTML = item.html;
    
    // Store current item reference on textarea to support resets
    tweetTextarea.dataset.currentItemId = item.id;
    
    // Generate default tweet template
    const defaultTweet = generateDefaultTweetText(item);
    tweetTextarea.value = defaultTweet;
    
    updateCharacterCounter();
  }

  /**
   * Crafts a clean, punchy tweet template under 280 characters
   */
  function generateDefaultTweetText(item) {
    const dateStr = item.date;
    const typeStr = item.type;
    
    // Type Emojis
    const icons = {
      'feature': '🚀',
      'issue': '⚠️',
      'announcement': '📢',
      'change': '🔄',
      'breaking': '💥',
      'general': '💡'
    };
    const emoji = icons[typeStr.toLowerCase()] || '💡';

    const header = `${emoji} BigQuery ${typeStr} (${dateStr}):\n\n`;
    const footer = `\n\nRead more: ${item.sourceLink || 'https://cloud.google.com/bigquery'}\n#BigQuery #GoogleCloud`;
    
    // Calculate space left for the body text
    const maxBodyLength = 280 - header.length - footer.length;
    
    // Strip HTML and clean whitespace
    let bodyText = stripHtml(item.html).replace(/\s+/g, ' ').trim();
    
    // Shorten descriptions if necessary
    if (bodyText.length > maxBodyLength) {
      bodyText = bodyText.substring(0, maxBodyLength - 3) + '...';
    }
    
    return `${header}${bodyText}${footer}`;
  }

  // ----------------------------------------------------
  // 6. TWEET INTERACTIONS & UTILITIES
  // ----------------------------------------------------

  function updateCharacterCounter() {
    const text = tweetTextarea.value;
    const len = text.length;
    charCounter.textContent = `${len} / 280`;

    // Progress Ring Calculations (Radius: 9, Circumference: 56.54)
    const circumference = 2 * Math.PI * 9;
    const progress = Math.min(len / 280, 1);
    const strokeDashoffset = circumference - (progress * circumference);
    charProgressRing.style.strokeDashoffset = strokeDashoffset;

    // Warning styling
    if (len > 280) {
      charCounter.style.color = 'var(--color-issue)';
      charProgressRing.style.stroke = 'var(--color-issue)';
      charWarning.classList.remove('hidden');
      sendTweetBtn.disabled = true;
      sendTweetBtn.style.opacity = '0.5';
    } else {
      charCounter.style.color = 'var(--text-muted)';
      charWarning.classList.add('hidden');
      sendTweetBtn.disabled = false;
      sendTweetBtn.style.opacity = '1';
      
      // Ring colors indicator
      if (len > 250) {
        charProgressRing.style.stroke = 'var(--color-accent)';
      } else {
        charProgressRing.style.stroke = 'var(--color-primary)';
      }
    }
  }

  // Reset to original template
  regenerateTweetBtn.addEventListener('click', () => {
    const activeId = tweetTextarea.dataset.currentItemId;
    const item = releaseNotes.find(n => n.id === activeId);
    if (item) {
      tweetTextarea.value = generateDefaultTweetText(item);
      updateCharacterCounter();
    }
  });

  // Hashtags Pills insertion
  hashtagPills.forEach(pill => {
    pill.addEventListener('click', () => {
      const tag = pill.dataset.tag;
      const text = tweetTextarea.value;
      
      // If tag is already in text, don't double add
      if (text.includes(tag)) return;
      
      // Append right before the hashtags block or at the end
      if (text.includes('#BigQuery') || text.includes('#GoogleCloud')) {
        // Insert it nicely before existing tags
        const parts = text.split('\n#');
        if (parts.length > 1) {
          const mainContent = parts[0];
          const remainingTags = parts.slice(1).map(t => '#' + t).join(' ');
          tweetTextarea.value = `${mainContent} ${tag}\n${remainingTags}`;
        } else {
          tweetTextarea.value = text + ' ' + tag;
        }
      } else {
        tweetTextarea.value = text + ' ' + tag;
      }
      
      updateCharacterCounter();
      tweetTextarea.focus();
    });
  });

  // Copy tweet text to clipboard
  copyTweetBtn.addEventListener('click', async () => {
    const text = tweetTextarea.value;
    try {
      await navigator.clipboard.writeText(text);
      
      // Success feedback animation
      copyTweetBtn.classList.add('btn-primary');
      copyTweetBtn.classList.remove('btn-secondary');
      copyTweetBtn.querySelector('.copy-icon').classList.add('hidden');
      copyTweetBtn.querySelector('.check-icon').classList.remove('hidden');
      copyBtnText.textContent = 'Copied!';
      
      setTimeout(() => {
        copyTweetBtn.classList.remove('btn-primary');
        copyTweetBtn.classList.add('btn-secondary');
        copyTweetBtn.querySelector('.copy-icon').classList.remove('hidden');
        copyTweetBtn.querySelector('.check-icon').classList.add('hidden');
        copyBtnText.textContent = 'Copy Text';
      }, 2000);
      
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  });

  // Post Tweet to X (Twitter Web Intent)
  sendTweetBtn.addEventListener('click', () => {
    const text = tweetTextarea.value;
    if (text.length > 280) return; // Prevent submission if over limit
    
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
  });

  // Close drawer clicks
  closeDrawerBtn.addEventListener('click', deselectCard);
  
  // Textarea input watcher
  tweetTextarea.addEventListener('input', updateCharacterCounter);

  // ----------------------------------------------------
  // 7. TOOLBAR ACTIONS (FILTERING & KEYWORD SEARCH)
  // ----------------------------------------------------

  // Filter Pill clicks
  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      filterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      
      currentFilter = pill.dataset.filter;
      renderFeed();
    });
  });

  // Search input change events
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (searchQuery.trim() !== '') {
      searchClearBtn.classList.remove('hidden');
    } else {
      searchClearBtn.classList.add('hidden');
    }
    renderFeed();
  });

  // Clear search input
  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    searchClearBtn.classList.add('hidden');
    renderFeed();
    searchInput.focus();
  });

  // Clear all filters empty state action
  clearFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    searchClearBtn.classList.add('hidden');
    
    filterPills.forEach(p => p.classList.remove('active'));
    document.querySelector('.filter-pill[data-filter="all"]').classList.add('active');
    currentFilter = 'all';
    
    renderFeed();
  });

  // Refresh feed buttons
  refreshBtn.addEventListener('click', () => fetchReleases(true));
  retryBtn.addEventListener('click', () => fetchReleases(true));

  // Initialize
  fetchReleases(false);
});
