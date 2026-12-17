(function () {
  var stageTree = document.getElementById('stage-tree');
  var stageMask = document.getElementById('stage-mask');
  var stageNotice = document.getElementById('stage-notice');
  var treeEl = document.getElementById('tree');
  var statusEl = document.getElementById('status');
  var flash = document.getElementById('flash');
  var noticeImg = stageNotice.querySelector('img');
  var maskEl = document.getElementById('mask');
  var maskCanvas = document.getElementById('mask-canvas');

  maskEl.textContent = "⠀⠀⠀⠀⠀⠀⠀⣀⣤⣶⣶⣿⣿⣿⣶⣶⣤⣄⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣠⣴⣶⣿⣿⣿⣿⣿⣷⣶⣦⣄⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⣰⣾⣿⣿⣿⣿⣿⣿⣿⣯⣭⣙⡛⠻⠷⣦⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣀⣴⠾⠟⢛⣋⣭⣽⣿⣿⣿⣿⣿⣿⣿⣿⣷⣄⠀⠀⠀⠀\n⠀⠀⠀⢀⣾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣷⣦⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣠⣴⣾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣦⠀⠀⠀\n⠀⠀⢀⡾⠿⠟⠛⠛⠛⠛⠛⠛⠿⢿⣿⣿⣿⣿⣿⣿⣿⣷⣦⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣴⣿⣿⣿⣿⣿⣿⣿⣿⡿⠿⠛⠛⠛⠛⠛⠛⠛⠿⠿⣷⡀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠙⠻⣿⣿⣿⣿⣿⣿⣿⣦⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣴⣿⣿⣿⣿⣿⣿⡿⠟⠋⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠙⠿⣿⣿⣿⡟⠉⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠙⢻⣿⣿⣿⠟⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣀⡀⠀⠀⠀⠀⠀⠈⠻⣿⣿⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣿⣿⠟⠁⠀⠀⠀⠀⠀⢀⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⣠⣴⣾⠿⠿⠛⠃⠀⠻⠷⢶⣤⣄⡀⠙⢿⣧⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣼⡿⠁⢀⣤⣶⣶⠿⠟⠀⠘⠛⠛⠿⢷⣦⣄⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⢤⠀⠀⠀⠀⢀⣾⢟⣩⣶⣾⣿⣿⣿⣿⣿⣿⣷⣮⣿⣿⣦⠀⠙⠀⡆⠀⠀⠀⠀⠀⠀⢰⠀⠋⢀⣼⣿⣫⣵⣾⣿⣿⣿⣿⣿⣿⣷⣦⣌⠻⣷⡀⠀⠀⠀⠀⡄⠀\n⠀⠈⢳⣤⣤⣶⣿⣇⠻⢿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡇⠀⠀⡇⠀⠀⠀⠀⠀⠀⣸⠀⠀⢸⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠷⣹⣿⣦⣤⣴⡞⠀⠀\n⢀⢴⡫⠿⠿⠟⠻⠿⣷⣶⣦⣤⣭⣭⡍⠉⣭⣭⣽⣷⡾⠟⠋⠀⠀⢰⣿⠀⠀⠀⠀⠀⠀⣿⡆⠀⠀⠙⠿⣷⣾⣯⣭⣭⠉⢛⣯⣭⣭⣥⣶⣾⠿⠿⠿⠿⠿⣟⡦⡀\n⠔⠋⠀⠀⠀⠀⠀⠀⠀⠉⠉⠛⠛⠛⠃⠀⠉⠉⠉⠀⠀⠀⠀⠀⠀⣼⣿⠀⠀⠀⠀⠀⠀⣿⣧⠀⠀⠀⠀⠀⠈⠉⠉⠉⠀⠘⠛⠛⠛⠋⠉⠀⠀⠀⠀⠀⠀⠀⠙⠢\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢰⣿⣿⠀⠀⠀⠀⠀⠀⣿⣿⡆⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣠⣿⣿⡏⠀⠀⠀⠀⠀⠀⢻⣿⣿⣄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣴⣿⢿⣿⡇⠀⠀⠀⠀⠀⠀⢸⣿⠿⣿⣦⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢠⣾⠟⠁⢸⣿⡇⠀⠀⠀⠀⠀⠀⢸⣿⡆⠈⠻⣷⡄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣀⣴⣾⡆⢠⡟⠁⠀⠀⢸⣿⠃⠀⠀⠀⠀⠀⠀⢸⣿⡇⠀⠀⠈⢻⡄⠰⣶⣤⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⠀\n⠀⢹⣷⣤⣀⡀⠀⠀⢀⣀⣀⣤⣴⣶⡿⠿⠛⠉⠀⢸⡀⠀⠀⠀⢸⣿⠀⠀⠀⠀⠀⠀⠀⠘⣿⡇⠀⠀⠀⢀⡇⠀⠈⠛⠿⢿⣶⣤⣄⣀⣀⡀⢀⣀⣀⣠⣴⣾⠃⠀\n⠀⠀⢿⣿⣿⠛⣿⣿⣿⡛⠛⠉⠉⠀⠀⠀⠀⠀⠀⠀⠁⠀⢰⣦⣌⠻⣷⣤⣀⣀⣀⣠⣤⣾⠟⣠⣴⡆⠀⠈⠀⠀⠀⠀⠀⠀⠀⠉⠉⠛⢛⣿⣿⣿⠛⣿⣿⡟⠀⠀\n⠀⠀⠈⢿⣿⣧⠈⢿⣿⣿⣆⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠉⠉⣤⣤⣍⣉⡛⢛⣋⣩⣥⣤⠉⠉⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣠⣿⣿⡿⠁⣼⣿⣿⠁⠀⠀\n⠀⠀⠀⠈⣿⣿⣆⠀⢻⣿⣿⣷⡄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣠⣾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣷⣄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢠⣾⣿⣿⡟⠁⣸⣿⣿⠃⠀⠀⠀\n⠀⠀⠀⠀⠈⢿⣿⣦⠀⠹⣿⣿⣿⣦⣀⣀⣀⣀⣀⣠⣤⣴⣾⣿⣿⣿⣿⣿⠟⠁⠈⠻⣿⣿⣿⣿⣿⣷⣦⣤⣤⣄⣀⣀⣀⣀⣴⣿⣿⣿⠏⠀⣴⣿⡿⠃⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠈⢿⣿⣷⡀⠈⢿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡿⠁⠀⠀⠀⠀⠙⢿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡿⠃⢀⣼⣿⡿⠁⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠻⣿⣿⣦⡀⠉⠛⠛⠛⠛⠛⠛⠛⠛⠛⣛⣿⣿⣟⣀⣀⣀⣀⣀⣀⣀⣈⣻⣿⣿⣛⠛⠛⠛⠛⠛⠛⠛⠛⠛⠉⢀⡴⣿⣿⠟⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠙⣿⣧⠙⠢⣄⠀⠀⠀⠀⠀⠀⠀⠀⠈⠉⠉⠉⠙⠛⠛⠛⠛⠛⠛⠋⠉⠉⠉⠁⠀⠀⠀⠀⠀⠀⠀⢀⣠⠖⠋⣼⣿⠋⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⢿⣧⡀⠈⠉⠒⠦⠤⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠤⠖⠚⠉⠀⢀⣼⠟⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠙⢷⡄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢠⣤⣤⣤⣤⣤⣤⡄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢠⡾⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠻⣆⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⢻⣿⣿⣿⣿⡟⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣰⠟⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠳⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⣿⣿⣿⣿⡄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⠞⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣸⣿⣿⣿⣿⡇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣿⣿⣿⣿⣿⣿⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣿⣿⣿⣿⣿⣿⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢻⣿⣿⣿⣿⡏⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⣿⣿⣿⣿⡇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣿⣿⣿⣿⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀\n⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠘⣿⣿⠏⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀";

  var TREE_MS = 4000;
  var MASK_MS = 5000;

  var STATUSES = [
    'locating secrets…',
    'bypassing the vibe check…',
    'uploading memes…',
    'encrypting the group chat…',
    'ACCESS GRANTED'
  ];

  var timers = [];

  function later(fn, ms) {
    var id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function files(names) {
    var node = {};
    names.forEach(function (name) { node[name] = null; });
    return node;
  }

  function buildTree() {
    var dlls = files([
      'kernel32.dll', 'ntdll.dll', 'user32.dll', 'gdi32.dll', 'advapi32.dll',
      'shell32.dll', 'ole32.dll', 'comctl32.dll', 'msvcrt.dll', 'wininet.dll',
      'urlmon.dll', 'crypt32.dll', 'bcrypt.dll', 'ws2_32.dll', 'dnsapi.dll',
      'rpcrt4.dll', 'sechost.dll', 'imm32.dll', 'hal.dll', 'cmd.exe',
      'notepad.exe', 'conhost.exe', 'taskmgr.exe'
    ]);
    dlls.drivers = { etc: files(['hosts', 'networks', 'protocol', 'services']) };
    dlls.config = files(['SYSTEM', 'SOFTWARE', 'SAM', 'DEFAULT']);

    var root = {
      'Program Files': {
        Google: {
          Chrome: {
            Application: files(['chrome.exe', 'chrome.dll', 'debug.log'])
          }
        },
        'Mozilla Firefox': files(['firefox.exe', 'xul.dll']),
        'Microsoft Office': files(['WINWORD.EXE', 'EXCEL.EXE', 'POWERPNT.EXE']),
        Steam: {
          steamapps: {
            common: {
              'Half-Life 3': files(['coming_soon.txt', 'release_date.txt']),
              'Team Fortress 2': files(['hl2.exe'])
            }
          }
        }
      },
      'Program Files (x86)': {
        'Internet Explorer': files(['iexplore.exe']),
        'Common Files': { System: files(['ado', 'ole db']) }
      },
      Users: {
        you: {
          Desktop: files([
            'passwords_FINAL.txt',
            'passwords_FINAL_v2.txt',
            'homework_final_FINAL(2).docx',
            'vacation.png'
          ]),
          Documents: {
            taxes: files(['2019.pdf', '2020.pdf', '2024_maybe.pdf']),
            notes: files(['ideas.txt', 'shopping.txt', 'dont_forget.txt'])
          },
          Downloads: Object.assign(files([
            'totally_not_a_virus.exe',
            'setup(1).exe',
            'setup(2).exe',
            'movie (1).mkv',
            'invoice.pdf'
          ]), {
            memes: files(['hack.jpg', 'cat.png', 'group_chat.txt'])
          }),
          Pictures: {
            Screenshots: files([
              'Screenshot (47).png',
              'Screenshot (48).png',
              'Screenshot (109).png'
            ])
          },
          AppData: {
            Local: { Temp: files(['tmp8F2A.tmp', 'tmp91CC.tmp', '~DF3B1.tmp']) }
          }
        },
        Public: {
          Desktop: files(['desktop.ini']),
          Downloads: {}
        }
      },
      Windows: {
        System32: dlls,
        SysWOW64: files(['cmd.exe', 'notepad.exe']),
        Fonts: files(['arial.ttf', 'consola.ttf', 'cour.ttf', 'times.ttf']),
        Temp: files(['~tmp1.tmp', '~tmp2.tmp'])
      },
      'definitely-not-suspicious': {
        'payload.bin': null,
        'readme.txt': null,
        logs: files(['access.log', 'error.log']),
        memes: files(['official_notice.jpg'])
      }
    };

    var lines = [
      'Microsoft Windows [Version 10.0.19045.3570]',
      '(c) Microsoft Corporation. All rights reserved.',
      '',
      'C:\\> tree /F',
      'Folder PATH listing',
      'Volume serial number is 1337-H4CK',
      'C:.'
    ];
    walk(root, '', lines);
    lines.push('');
    lines.push('C:\\>');
    return lines;
  }

  function walk(node, prefix, lines) {
    var keys = Object.keys(node);
    keys.forEach(function (key, index) {
      var last = index === keys.length - 1;
      lines.push(prefix + (last ? '└───' : '├───') + key);
      var child = node[key];
      if (child && typeof child === 'object') {
        walk(child, prefix + (last ? '    ' : '│   '), lines);
      }
    });
  }

  var lines = buildTree();

  function playTree() {
    stageMask.hidden = true;
    stageNotice.hidden = true;
    flash.hidden = true;
    flash.classList.remove('on');
    stageTree.hidden = false;
    treeEl.textContent = '';
    stageTree.scrollTop = 0;

    var shown = 0;
    var started = performance.now();

    function tick() {
      var elapsed = performance.now() - started;
      var progress = Math.min(1, elapsed / (TREE_MS - 250));
      var target = Math.min(lines.length, Math.round(14 + progress * (lines.length - 14)));
      if (target > shown) {
        treeEl.textContent = lines.slice(0, target).join('\n');
        shown = target;
        stageTree.scrollTop = stageTree.scrollHeight;
      }
      if (shown < lines.length) later(tick, 32);
    }

    tick();
    later(playMask, TREE_MS);
  }

  var DOTS = [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [1, 1], [1, 2],
    [0, 3], [1, 3]
  ];

  function drawMask() {
    var lines = maskEl.textContent.split('\n');
    var cols = Array.from(lines[0]).length;
    var rows = lines.length;
    var dot = 4;
    var ctx = maskCanvas.getContext('2d');
    maskCanvas.width = cols * 2 * dot;
    maskCanvas.height = rows * 4 * dot;
    ctx.fillStyle = '#33ff33';
    lines.forEach(function (line, y) {
      Array.from(line).forEach(function (ch, x) {
        var bits = ch.codePointAt(0) - 0x2800;
        if (bits < 0 || bits > 255) return;
        for (var i = 0; i < 8; i++) {
          if ((bits & (1 << i)) === 0) continue;
          ctx.fillRect((x * 2 + DOTS[i][0]) * dot, (y * 4 + DOTS[i][1]) * dot, dot, dot);
        }
      });
    });
  }

  function fitMask() {
    if (stageMask.hidden || !maskCanvas.width) return;
    var maxWidth = Math.max(80, window.innerWidth - 16);
    var maxHeight = Math.max(80, window.innerHeight - 96);
    var scale = Math.min(maxWidth / maskCanvas.width, maxHeight / maskCanvas.height);
    maskCanvas.style.width = (maskCanvas.width * scale) + 'px';
    maskCanvas.style.height = (maskCanvas.height * scale) + 'px';
  }

  function playMask() {
    stageTree.hidden = true;
    stageNotice.hidden = true;
    stageMask.hidden = false;
    fitMask();
    statusEl.textContent = STATUSES[0];

    STATUSES.forEach(function (line, index) {
      if (index === 0) return;
      later(function () { statusEl.textContent = line; }, index * 900);
    });

    later(playNotice, MASK_MS);
  }

  function playNotice() {
    flash.hidden = false;
    flash.classList.remove('on');
    void flash.offsetWidth;
    flash.classList.add('on');

    later(function () {
      stageMask.hidden = true;
      stageNotice.hidden = false;
      noticeImg.classList.remove('pop');
      void noticeImg.offsetWidth;
      noticeImg.classList.add('pop');
    }, 90);
  }

  function start() {
    clearTimers();
    playTree();
  }

  function onNoticeClick(event) {
    if (event.target.closest('a')) return;
    start();
  }

  function onKey(event) {
    if (stageNotice.hidden) return;
    if (event.key === 'r' || event.key === 'R') start();
  }

  stageNotice.addEventListener('click', onNoticeClick);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', fitMask);
  drawMask();
  start();
})();
