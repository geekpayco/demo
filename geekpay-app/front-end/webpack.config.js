const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');
const TerserPlugin = require('terser-webpack-plugin');
const {
	ProvidePlugin,
	DefinePlugin
} = require('webpack');

module.exports = (env, argv) => {
	const isProduction = argv.mode === 'production';

	return {
		target:       'web',
		entry:        './src/index.tsx',
		watchOptions: {
			ignored: /node_modules/
		},
		output:       {
			filename:         isProduction ? '[name].[contenthash:6].js' : '[name].js',
			chunkFilename:    isProduction ? '[name].[contenthash:6].js' : '[name].chunk.js',
			cssFilename:      isProduction ? '[name].[contenthash:6].css' : '[name].css',
			cssChunkFilename: isProduction ? '[name].[contenthash:6].css' : '[name].chunk.css',
			path:             path.resolve(__dirname, 'build'),
			publicPath:       '/',
			clean:            true,
		},
		resolve:      {
			modules:    ['./src', 'node_modules'],
			extensions: ['.tsx', '.ts', '.js', '.json'],
			fallback:   {
				url:    require.resolve('url'),
				assert: require.resolve('assert'),
				crypto: require.resolve('crypto-browserify'),
				http:   require.resolve('stream-http'),
				https:  require.resolve('https-browserify'),
				os:     require.resolve('os-browserify/browser'),
				buffer: require.resolve('buffer/'),
				stream: require.resolve('stream-browserify'),
			},
		},
		module:       {
			rules: [{
				test:    /\.tsx?$/,
				use:     'ts-loader',
				exclude: /node_modules/,
			}, {
				test: /\.scss$/,
				use:  ['style-loader', 'css-loader', 'sass-loader']
			}, {
				test: /\.css$/,
				use:  [isProduction ? MiniCssExtractPlugin.loader : 'style-loader', 'css-loader']
			}, {
				test: /\.(png|svg)$/i,
				type: 'asset/resource'
			}]
		},
		plugins:      [
										new DefinePlugin({
											'process.env': JSON.stringify(Object.keys(process.env).reduce((acc, key) => key.startsWith('REACT_APP') ? {
												...acc,
												[key]: process.env[key]
											} : acc, {})),
										}),
										new HtmlWebpackPlugin({
											template:           './public/index.html',
											minify:             isProduction,
											inject:             true,
											templateParameters: {
												'BASE_URL': process.env.REACT_APP_BASE_URL || 'http://localhost:3000',
												'GA_ID':    process.env.REACT_APP_GA_ID || 'GA',
												'GTM_ID':   process.env.REACT_APP_GTM_ID || 'GTM',
											}
										}),
										isProduction && new MiniCssExtractPlugin({
											filename: '[name].[contenthash].css'
										}),
										new ProvidePlugin({
											Buffer: ['buffer', 'Buffer'],
										})].filter(Boolean),
		optimization: {
			nodeEnv:           argv.mode,
			removeEmptyChunks: true,
			usedExports:       true,
			runtimeChunk:      true,
			minimize:          isProduction,
			minimizer:         isProduction ? [
				'...',
				new TerserPlugin({
					parallel: true,
				}),
				new CssMinimizerPlugin()
			] : [
				'...',
				new CssMinimizerPlugin()
			],
			splitChunks:       {
				chunks:      'all',
				maxSize:     256000,
				minSize:     25600,
				cacheGroups: {
					vendor: {
						test:               /[\\/]node_modules[\\/]/,
						chunks:             'initial',
						minChunks:          1,
						reuseExistingChunk: true,
					},
					common: {
						name:               'common',
						chunks:             'async',
						reuseExistingChunk: false,
					},
				},
			},
		},
		devServer:    {
			hot:                true,
			historyApiFallback: true,
			port:               3000,
		},
		devtool:      'source-map',
	};
};
