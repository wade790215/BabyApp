# -*- coding: utf-8 -*-
"""在背景用「看不到視窗」的瀏覽器開一頁。tools/paper-scenes.py 和 tools/bear-rig.py 用。

以前那兩支是 webbrowser.open()：每跑一次就在使用者平常用的瀏覽器多跳一個分頁，跑十次就十個（2026-12-13 使用者說的）。
現在自己找 Chrome（沒有就 Edge）的執行檔，用 headless 模式、一個用完就丟的設定檔資料夾開，畫完把那個行程關掉：
不跳視窗、不動使用者的瀏覽器、不留分頁。

    close = open_page(url)             # 回一個函式；畫完（或逾時、出錯）一定要叫它，所以用 try/finally 包
    close = open_page(url, show=True)  # 照舊用看得到的預設瀏覽器開（除錯用；兩支工具的 --show）

找不到 Chrome／Edge 才退回 webbrowser.open()（會開分頁，會印一行說明）。
只關自己開的那一個行程（照 PID），不會去碰使用者開著的瀏覽器。
"""
import os
import shutil
import subprocess
import sys
import tempfile
import time
import webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))


def find_browser():
    """Chrome 優先、再來 Edge。回執行檔的路徑，找不到回 None。"""
    if sys.platform == 'win32':
        bases = [os.environ.get(k) for k in ('ProgramFiles', 'ProgramFiles(x86)', 'LocalAppData')]
        for tail in (r'Google\Chrome\Application\chrome.exe', r'Microsoft\Edge\Application\msedge.exe'):
            for base in bases:
                path = os.path.join(base, tail) if base else None
                if path and os.path.isfile(path):
                    return path
        return None
    if sys.platform == 'darwin':
        for path in ('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
                     '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'):
            if os.path.isfile(path):
                return path
    for name in ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'msedge', 'microsoft-edge'):
        path = shutil.which(name)
        if path:
            return path
    return None


def open_page(url, show=False):
    """開那一頁，回一個「收掉」的函式（可以叫很多次）。"""
    exe = None if show else find_browser()
    if not exe:
        if not show:
            print('找不到 Chrome 或 Edge，改用預設瀏覽器開（會多一個分頁）。', flush=True)
        webbrowser.open(url)
        return lambda: None
    # 設定檔資料夾放在專案的 Builds/ 底下，不放系統的暫存區：這台的 python 是 Microsoft Store 版，
    # 它看到的 AppData（暫存區也在裡面）是隔離的另一份，瀏覽器會寫到真的那一份、這裡刪的卻是隔離的那一份，刪不乾淨。
    base = os.path.join(os.path.dirname(HERE), 'Builds')
    os.makedirs(base, exist_ok=True)
    profile = tempfile.mkdtemp(prefix='quiet-browser-', dir=base)
    flags = subprocess.CREATE_NO_WINDOW if sys.platform == 'win32' else 0
    try:
        proc = subprocess.Popen(
            [exe, '--headless=new', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check',
             '--disable-extensions', '--window-size=1600,1000', url],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=flags)
    except OSError:
        shutil.rmtree(profile, ignore_errors=True)   # 開不起來：剛建的設定檔資料夾不要留著
        raise
    closed = []

    def close():
        if closed:
            return
        closed.append(True)
        if proc.poll() is None:
            if sys.platform == 'win32':     # 連它自己生的子行程一起收（照 PID，只會收到這一棵）
                subprocess.run(['taskkill', '/PID', str(proc.pid), '/T', '/F'],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=flags)
            if proc.poll() is None:
                proc.terminate()
            try:
                proc.wait(10)
            except subprocess.TimeoutExpired:
                proc.kill()
        for _ in range(20):                 # 行程剛結束時檔案還鎖著，等一下再刪
            shutil.rmtree(profile, ignore_errors=True)
            if not os.path.exists(profile):
                break
            time.sleep(0.25)

    close.pid = proc.pid
    return close
