
const path = require("path");

module.exports = {
  mode: "development",

  entry: {
    // background: "./src/background/index.ts",
    content: "./src/content/index.ts",
    // popup: "./src/popup/index.ts"
  },

  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "[name].js",
    clean: true
  },

  resolve: {
    extensions: [".ts", ".js"]
  },

  module: {
    rules: [
      {
        test: /\.ts$/,
        use: "ts-loader",
        exclude: /node_modules/
      }
    ]
  },

  devtool: "inline-source-map"
};
