import os
import time
import xml.etree.ElementTree as ET
import requests
from flask import Flask, jsonify, render_template

app = Flask(__name__)

# Cache configuration
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
cache = {
    "data": None,
    "last_fetched": 0,
    "expiry_seconds": 600  # 10 minutes cache
}

def fetch_and_parse_feed(force_refresh=False):
    now = time.time()
    if not force_refresh and cache["data"] is not None and (now - cache["last_fetched"]) < cache["expiry_seconds"]:
        return cache["data"], False

    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Parse XML
        root = ET.fromstring(response.content)
        
        # Atom Namespace
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title_elem = entry.find('atom:title', ns)
            id_elem = entry.find('atom:id', ns)
            updated_elem = entry.find('atom:updated', ns)
            
            title = title_elem.text if title_elem is not None else "Unknown Date"
            id_val = id_elem.text if id_elem is not None else ""
            updated = updated_elem.text if updated_elem is not None else ""
            
            # Find alternate link
            link = ""
            for link_elem in entry.findall('atom:link', ns):
                if link_elem.attrib.get('rel') == 'alternate':
                    link = link_elem.attrib.get('href', '')
                    break
            if not link:
                # Fallback to first link found
                link_elem = entry.find('atom:link', ns)
                if link_elem is not None:
                    link = link_elem.attrib.get('href', '')

            content_elem = entry.find('atom:content', ns)
            content = content_elem.text if content_elem is not None else ""
            
            entries.append({
                "title": title,
                "id": id_val,
                "updated": updated,
                "link": link,
                "content": content
            })
            
        cache["data"] = entries
        cache["last_fetched"] = now
        return entries, True
    except Exception as e:
        print(f"Error fetching or parsing feed: {e}")
        # If fetch fails but we have cached data, return it
        if cache["data"] is not None:
            return cache["data"], False
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        entries, fetched_live = fetch_and_parse_feed(force_refresh=False)
        return jsonify({
            "status": "success",
            "source": "cache" if not fetched_live else "live",
            "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_fetched"])),
            "releases": entries
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@app.route('/api/releases/refresh')
def force_refresh_releases():
    try:
        entries, fetched_live = fetch_and_parse_feed(force_refresh=True)
        return jsonify({
            "status": "success",
            "source": "live",
            "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_fetched"])),
            "releases": entries
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Running on port 5000 by default
    app.run(debug=True, host='127.0.0.1', port=5000)
