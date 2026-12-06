# Neuron Quest

A browser game that teaches vanilla neural networks from first principles. You start by fitting a line by hand and end by training a network that reads handwritten digits.

**Play it:** https://neuron-quest.netlify.app

## What it teaches

Fifteen levels in five acts. Each level unlocks the next.

1. **The Single Neuron:** a model is a function with knobs. Fit a line by hand, score it with a loss, walk downhill with gradient descent, then build a neuron that decides with a sigmoid and learns with log loss.
2. **The Wall:** try to split XOR with one line and see why one neuron can never do it (the best single line gets 75%). Then add a hidden layer and watch it bend space so one line works.
3. **Forward and Backward:** layers as matrices, backprop by hand, a gradient check, and the full training loop.
4. **When Training Breaks:** case files with one planted flaw each. Diagnose the broken trainer before the reveal. Then see overfitting: 100% on training data, worse on test data.
5. **Hero:** write the network yourself in the Code Lab (sigmoid, neuron, logLoss, neuronGrad, forward, backward, train), checked by hidden tests. Train a 64 input, 10 output network on real handwritten digits, look inside its hidden neurons, and test it on digits you draw. Last, explain it all from memory.

Other parts:

- **Review:** spaced repetition cards (SM-2) for what you finished.
- **Lab:** a free playground to train small networks on toy datasets.
- **Codex:** every formula you have earned so far.
- **Export:** a progress summary and a study tracker to copy or download, plus a save file to move progress between devices. Teacher mode here unlocks every level.

## How it works

- Plain HTML, CSS and JavaScript. No framework, no build step, no backend.
- `js/nn.js` is a small multilayer perceptron written to be read: forward pass, backprop, softmax, sigmoid, tanh and ReLU. The Code Lab checks your code against it.
- Code Lab tests run in a Web Worker so your code cannot freeze the page.
- Digit data is scikit-learn's `load_digits` (UCI optdigits, 1797 images of 8x8 pixels), split into 1500 for training and 297 for testing.
- Toy datasets (blobs, XOR and others) are generated from fixed seeds, so every player sees the same points.
- Progress is saved in your browser with `localStorage`. Nothing is sent anywhere.
- Math is rendered with KaTeX. Fonts are bundled, so the game works offline.

## Run it locally

Clone the repo and serve the folder with any static server:

```
git clone https://github.com/Wamikmk/neuron-quest.git
cd neuron-quest
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Project layout

```
index.html          entry page, loads the scripts in order
css/app.css         all styles, light and dark themes
js/util.js          DOM helpers, seeded random numbers, storage
js/nn.js            the neural network
js/data.js          toy datasets and the best single line check
js/digits-data.js   the digits dataset, packed as text
js/plot.js          charts and decision boundaries
js/engine.js        levels, progress and routing
js/playground.js    the training playground
js/codelab.js       the Code Lab and its hidden tests
js/review.js        spaced review, Codex, Lab and Export pages
js/levels/          the five acts and the review cards
vendor/             KaTeX and the fonts
```

## Credits

- [KaTeX](https://katex.org) 0.19.1, MIT license.
- Fonts: Fraunces, IBM Plex Sans and JetBrains Mono, all under the SIL Open Font License.
- Digits data: the UCI optdigits dataset, as shipped with scikit-learn.

## License

MIT, see [LICENSE](LICENSE). The files in `vendor/` keep their own licenses, listed under Credits.
