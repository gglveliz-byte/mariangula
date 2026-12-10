"""Small Render preview server for static web files, including HTTP ranges for video."""
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os,re,shutil

WEB = Path(__file__).resolve().parents[1] / 'web'

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)
    def list_directory(self,path):
        self.send_error(HTTPStatus.NOT_FOUND)
        return None
    def send_head(self):
        self._remaining = None
        h = self.headers.get('Range')
        if not h:
            return super().send_head()
        path=Path(self.translate_path(self.path))
        if not path.is_file() or not path.resolve().is_relative_to(WEB):
            return super().send_head()
        f=path.open('rb')
        n=os.fstat(f.fileno()).st_size
        m=re.fullmatch(r'bytes=(\d*)-(\d*)',h)
        if m and n and (m[1] or m[2]):
            if m[1]:
                start=int(m[1]); end=min(n-1,int(m[2])) if m[2] else n-1
            else:
                start=max(0,n-int(m[2]));end=n-1
            if start<=end:
                f.seek(start); self._remaining=end-start+1
                self.send_response(HTTPStatus.PARTIAL_CONTENT)
                self.send_header('Content-Type',self.guess_type(str(path)))
                self.send_header('Content-Length',str(self._remaining))
                self.send_header('Content-Range',f'bytes {start}-{end}/{n}')
                self.end_headers()
                return f
        f.close()
        self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
        self.send_header('Content-Range',f'bytes */{n}')
        self.send_header('Content-Length','0')
        self.end_headers()
        return None
    def end_headers(self):
        self.send_header('Accept-Ranges','bytes')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Robots-Tag','noindex')
        super().end_headers()
    def copyfile(self,source,outputfile):
        if self._remaining is None:
            shutil.copyfileobj(source,outputfile)
            return
        left=self._remaining
        while left:
            data=source.read(min(left,64*1024))
            if not data:break
            outputfile.write(data)
            left-=len(data)

if __name__ == '__main__':
    server = ThreadingHTTPServer(('0.0.0.0', int(os.environ.get('PORT','8000'))), Handler)
    server.serve_forever()
