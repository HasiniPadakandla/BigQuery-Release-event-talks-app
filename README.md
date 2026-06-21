# 📢 BigQuery Release Pulse Tracker

BigQuery Release Pulse is a premium, modern web application that monitors, classifies, and tracks the official Google Cloud BigQuery release notes. It parses the live RSS/Atom XML feed from Google, renders the items in a gorgeous timeline, and provides a customized Tweet composer to instantly format and share key updates with the community on X (formerly Twitter).

---

## ✨ Features

- **🌐 Live Feed Fetcher & Parser**: Automatically pulls release updates from the official Google Cloud BigQuery Atom feed.
- **🏷️ Automated Classification**: Parses entry HTML content and breaks updates down into individual categorizations:
  - **Feature** (Indigo)
  - **Announcement** (Teal)
  - **Issue** (Amber)
  - **Deprecation** (Rose)
  - **General** (Slate)
- **🔍 Real-Time Search & Filters**: Search keywords, SQL syntax, or dates dynamically. Toggle filter pills to view specific update types.
- **⏱️ Interactive Sync**: Pulls live changes on-demand using a refresh button with visual loading states.
- **🐦 Built-in Tweet Composer**:
  - Live character count checking (280 limit).
  - SVG progress indicator ring (turns orange/red as limits approach).
  - Copy to clipboard & web intent sharing buttons.
  - Interactive "Mock Twitter Card Preview" showing how the post will look on X.
- **💎 Glassmorphism UI/UX**: Designed with a high-contrast dark theme, glowing background orbs, smooth hover effects, loading skeletons, and interactive feedback toasts.

---

## 🛠️ Tech Stack

- **Backend**: Python, Flask, Requests, XML.etree.ElementTree (Standard Library)
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom Variables, Keyframe Animations), Vanilla JavaScript (ES6)
- **Icons & Typography**: Lucide Icons, Google Fonts (Outfit, Inter, JetBrains Mono)

---

## 🚀 Getting Started

### Prerequisites

Make sure you have Python 3.8+ installed.

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/HasiniPadakandla/BigQuery-Release-event-talks-app.git
   cd BigQuery-Release-event-talks-app
   ```

2. **Install dependencies**:
   ```bash
   pip install flask requests
   ```

3. **Run the Flask application**:
   ```bash
   python app.py
   ```

4. **Access the app**:
   Open your browser and navigate to `http://127.0.0.1:5000`

---

## 📁 Repository Structure

```
├── app.py                  # Flask server and XML Parsing logic
├── templates/
│   └── index.html          # HTML Layout and Modal Structure
├── static/
│   ├── css/
│   │   └── styles.css      # Core Design System, Variables and Animations
│   └── js/
│       └── app.js          # DOM rendering, filters, sorting and Tweet composition
├── .gitignore              # Configured ignore paths
└── README.md               # Project documentation
```

---

## 💡 How It Works

### XML Parsing
Google Cloud BigQuery publishes its release notes as an Atom XML feed. The backend (`app.py`) fetches this feed and parses it. Because multiple items can be listed under a single day's entry, we parse the entry description using a regular expression separator targeting `<h3>` tags:
```python
parts = re.split(r'<h3>(.*?)</h3>', content_html)
```
This splits the HTML into structural blocks of `(Type, Body)` which are sent to the frontend as a clean JSON payload.

### Tweet Composer Intent
When sharing an update, the JavaScript client automatically extracts the update summary, applies relevant hashtags, formats the link, and opens a new window referencing Twitter's Web Intent:
`https://twitter.com/intent/tweet?text=YOUR_TEXT`

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.
