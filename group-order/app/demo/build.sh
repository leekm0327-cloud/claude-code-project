#!/bin/sh
# 체험판 한 묶음을 group-order/build/demo 에 만듭니다.
cd "$(dirname "$0")" && out=../../build/demo && mkdir -p $out/font $out/img && cp ../public/font/* $out/font/ && cp ../public/img/* $out/img/ && cp index.html ../public/style.css $out/ && npx --yes esbuild@0.25.0 demo.js --bundle --minify --charset=utf8 --format=iife --outfile=$out/demo.js
