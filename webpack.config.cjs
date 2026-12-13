const fs = require("fs");
const path = require("path");

const PUBLIC_DIR = path.resolve(__dirname, "public");

function collectFiles(directory, base = "") {
  const files = [];

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const relative = base ? `${base}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      files.push(...collectFiles(path.join(directory, entry.name), relative));
    } else if (entry.isFile()) {
      files.push(relative);
    }
  }

  return files;
}

/**
 * public/ 配下の manifest.json や popup.html / popup.css を dist/ にコピーします。
 * copy-webpack-plugin を追加せずに済むように、webpack 5 のプラグインとして実装しています。
 */
class CopyPublicPlugin {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap("CopyPublicPlugin", (compilation) => {
      compilation.hooks.processAssets.tap(
        {
          name: "CopyPublicPlugin",
          stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL,
        },
        () => {
          if (!fs.existsSync(PUBLIC_DIR)) {
            return;
          }

          for (const relative of collectFiles(PUBLIC_DIR)) {
            if (compilation.getAsset(relative)) {
              continue;
            }

            const source = fs.readFileSync(path.join(PUBLIC_DIR, relative));
            compilation.emitAsset(
              relative,
              new compiler.webpack.sources.RawSource(source)
            );
          }
        }
      );
    });
  }
}

module.exports = (_env, argv) => {
  const isProduction = argv.mode === "production";

  return {
    mode: isProduction ? "production" : "development",

    entry: {
      // TypeScript 7 は tsc で .build/ に出力し、webpack はその JavaScript を束ねます。
      // （npm run build / npm run watch が tsc を先に実行します）
      content: "./.build/content/index.js",
      popup: "./.build/popup/index.js",
    },

    output: {
      path: path.resolve(__dirname, "dist"),
      filename: "[name].js",
      clean: true,
    },

    resolve: {
      extensions: [".js"],
    },

    plugins: [new CopyPublicPlugin()],

    devtool: isProduction ? "source-map" : "inline-source-map",
  };
};
