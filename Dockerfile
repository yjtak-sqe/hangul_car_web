FROM nginx:alpine
COPY index.html .nojekyll /usr/share/nginx/html/
COPY css   /usr/share/nginx/html/css
COPY js    /usr/share/nginx/html/js
COPY lib   /usr/share/nginx/html/lib
COPY music /usr/share/nginx/html/music
COPY classic /usr/share/nginx/html/classic
