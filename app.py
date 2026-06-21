import os
import re
import xml.etree.ElementTree as ET
import requests
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache for the release notes
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
_cached_notes = None
_cached_time = None

def parse_release_notes(xml_content):
    """
    Parses the BigQuery release notes Atom feed and extracts structured release items.
    """
    try:
        root = ET.fromstring(xml_content)
    except ET.ParseError as e:
        print(f"XML Parse Error: {e}")
        return []

    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    entries = []
    
    for entry in root.findall('atom:entry', ns):
        title_elem = entry.find('atom:title', ns)
        date_str = title_elem.text.strip() if title_elem is not None else "Unknown Date"
        
        updated_elem = entry.find('atom:updated', ns)
        updated_str = updated_elem.text.strip() if updated_elem is not None else ""
        
        # Link
        link_elem = entry.find("atom:link[@rel='alternate']", ns)
        if link_elem is None:
            link_elem = entry.find("atom:link", ns)
        link_href = link_elem.attrib.get('href', '') if link_elem is not None else ''
        
        # Content (HTML)
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        # Extract items by parsing the H3 headers in the CDATA HTML
        items = []
        if content_html:
            # Split content using <h3>(.*?)</h3> to find categories and paragraphs
            parts = re.split(r'<h3>(.*?)</h3>', content_html)
            if len(parts) > 1:
                # First element is empty space before the first h3
                for i in range(1, len(parts), 2):
                    item_type = parts[i].strip()
                    item_body = parts[i+1].strip() if i+1 < len(parts) else ""
                    
                    # Clean up some common spacing issues in the bodies
                    # Note: We keep HTML tags like <p>, <a>, <code>, <ul>, <li> intact
                    items.append({
                        'type': item_type,
                        'body': item_body
                    })
            else:
                items.append({
                    'type': 'General',
                    'body': content_html.strip()
                })
        else:
            items.append({
                'type': 'General',
                'body': '<p>No content details provided.</p>'
            })
            
        entries.append({
            'date': date_str,
            'updated': updated_str,
            'link': link_href,
            'items': items
        })
        
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    global _cached_notes
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if _cached_notes is None or force_refresh:
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
            response = requests.get(FEED_URL, headers=headers, timeout=15)
            response.raise_for_status()
            _cached_notes = parse_release_notes(response.content)
        except Exception as e:
            # If request fails but we have cached data, return cached data with warning
            if _cached_notes is not None:
                return jsonify({
                    'status': 'warning',
                    'message': f"Failed to fetch live feed. Showing cached data. Error: {str(e)}",
                    'data': _cached_notes
                })
            return jsonify({
                'status': 'error',
                'message': f"Failed to fetch release notes: {str(e)}",
                'data': []
            }), 500
            
    return jsonify({
        'status': 'success',
        'data': _cached_notes
    })

if __name__ == '__main__':
    # Ensure templates and static folders exist
    os.makedirs('templates', exist_ok=True)
    os.makedirs('static/css', exist_ok=True)
    os.makedirs('static/js', exist_ok=True)
    
    app.run(debug=True, port=5000)
