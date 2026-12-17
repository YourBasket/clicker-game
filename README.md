# Dawn Clicker

A browser clicker game in plain HTML, CSS and JavaScript. Nothing to install or build.

## Play it

Open `index.html` in a browser. To play from other devices on your network, run this in the folder:

```
python3 -m http.server 8000
```

Then open `http://<your-pi's-address>:8000`.

## Add your theme

1. Put your photos in `images/`.
2. Open `config.js` and type each path between the quotes, like `image: "images/cat.jpg"`.

| What | Where in `config.js` |
| --- | --- |
| The picture you click | `images.clicker` |
| Surprise bonus | `images.bonus` |
| Background photo | `images.background` |
| Upgrade icons | `image` on each upgrade |
| Title, names, colours, prices | same file, labelled |

Anything left as `""` keeps its placeholder. File names are case sensitive on GitHub, so `Cat.JPG` and `cat.jpg` are different files.

## Files

- `config.js`: theme, names, pictures, prices
- `game.js`: how the game works
- `style.css`: layout
- `index.html`: the page
