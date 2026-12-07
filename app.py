from flask import Flask, render_template, jsonify

app = Flask(__name__)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/manifest.json")
def manifest():
    return jsonify({
        "name": "Gradačačka Mafija",
        "short_name": "Mafija",
        "start_url": "/",
        "display": "standalone",
        "background_color": "#070709",
        "theme_color": "#070709",
        "orientation": "portrait",
        "icons": [
            {"src": "/static/icon.png", "sizes": "1024x1024", "type": "image/png"}
        ]
    })


if __name__ == "__main__":
    [invalid URL](debug=True, host="0.0.0.0", port=5000)