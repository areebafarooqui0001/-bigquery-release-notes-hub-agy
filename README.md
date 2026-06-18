# BigQuery Release Notes Hub

A premium, interactive web application built with **Python Flask** and **Vanilla HTML, CSS, and JavaScript**. This application fetches the official Google Cloud BigQuery release notes Atom feed, dynamically segments it into individual cards by category, and allows you to select and Tweet about any specific update directly with pre-composed, character-limit-safe templates.

🚀 **Local Server URL**: [http://127.0.0.1:5000](http://127.0.0.1:5000)

---

## ✨ Features

- **Granular Feed Segmentation**: Instead of displaying bulk daily updates, the client parses the RSS feed and splits announcements by their internal headings (`<h3>` tags). This lets you view and share individual features, issues, and changes.
- **Glassmorphic UI**: High-tech modern dark mode style using custom CSS grids, frosted backgrounds, pulsing connection indicators, and transition animations.
- **Interactive Tweet (X) Composer**:
  - Automatically structures tweets based on selected cards with appropriate emojis, headers, truncated summaries, and direct GCP documentation links.
  - Live character counter with an SVG progress ring.
  - Quick-append hashtag pills (`#BigQuery`, `#GoogleCloud`).
  - Native integration with Twitter's Web Intent system (`twitter.com/intent/tweet`).
- **Live Search & Category Filter**: Search titles, dates, or content in real-time, or filter updates by Features, Announcements, Issues, Changes, and Breaking.
- **Smart Cache Routing**: Features local caching (10 minutes) for feed requests to optimize loading speed, with a manual header Refresh button to force a clean server-side fetch.

---

## 🛠️ Technical Stack

- **Backend**: Python 3, Flask, XML.etree.ElementTree, Requests
- **Frontend**: Vanilla HTML5 (Semantic Structure), Vanilla CSS3 (Custom Variables, Flexbox, Grids, Animations), Vanilla JavaScript (ES6+, DOMParser, Fetch API)
- **Icons**: Customized inline SVG graphics

---

## 💻 Quick Start & Setup

### Prerequisites
Make sure you have Python 3 installed.

### Installation
1. Clone this repository:
   ```bash
   git clone https://github.com/areebafarooqui0001/-bigquery-release-notes-hub-agy.git
   cd -bigquery-release-notes-hub-agy
   ```

2. Install dependencies:
   ```bash
   pip install flask requests
   ```

3. Run the development server:
   ```bash
   python app.py
   ```

4. Open your browser and navigate to:
   **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📂 Project Structure

```
├── static/
│   ├── css/
│   │   └── style.css      # Core styles, variables, animations & layouts
│   └── js/
│       └── app.js         # API handlers, DOM segmenter, search, selection & composer
├── templates/
│   └── index.html         # Main dashboard markup structure
├── app.py                 # Flask server, Atom feed parser, cache controls
├── .gitignore             # Ignored files (pycache, envs, IDE configurations)
└── README.md              # Project documentation
```

---

## 📄 License
This project is licensed under the MIT License. Feel free to modify and adapt it for your own needs.
