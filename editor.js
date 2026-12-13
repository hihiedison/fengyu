/* Edit the slide text in the browser and export a clean copy of the HTML. */
(() => {
  'use strict';
  const stage = document.getElementById('stage');
  const panel = document.getElementById('text-editor');
  const toggle = document.getElementById('edit-text');
  const heading = document.getElementById('text-editor-heading');
  const fields = document.getElementById('text-editor-fields');
  const status = document.getElementById('text-editor-status');
  const download = document.getElementById('download-edited-html');
  const draft = document.documentElement.cloneNode(true);
  const comments = [...document.childNodes]
    .filter(node => node.nodeType === Node.COMMENT_NODE)
    .map(node => '<!--' + node.data + '-->\n').join('');
  const selector = '#stage article *, #stage .case-sequence *';
  const original = [...draft.querySelectorAll(selector)];
  const editable = [...stage.querySelectorAll('article *, .case-sequence *')];
  const slots = [];
  const blank = '\u200B';
  const clean = value => value.replaceAll(blank, '');
  let edited = false;

  function warnUnsaved(event) {
    event.preventDefault();
    event.returnValue = true;
  }

  function markEdited() {
    if (!edited) window.addEventListener('beforeunload', warnUnsaved);
    edited = true;
    status.textContent = '已修改，請下載修訂版保存。';
    download.disabled = false;
  }

  function readText(element) {
    return clean([...element.childNodes].map(node =>
      node.nodeType === Node.TEXT_NODE ? node.data : '\n').join(''));
  }

  function writeText(element, value) {
    const nodes = value.split('\n').flatMap((line, index) => {
      const text = document.createTextNode(line || blank);
      return index ? [document.createElement('br'), text] : [text];
    });
    element.replaceChildren(...nodes);
  }

  editable.forEach((element, index) => {
    if (element.namespaceURI !== 'http://www.w3.org/1999/xhtml' ||
        element.closest('script,style,noscript,video')) return;
    const textNodes = [...element.childNodes].flatMap((node, position) =>
      node.nodeType === Node.TEXT_NODE && node.data.trim() ? [position] : []);
    if (!textNodes.length) return;

    element.dataset.editSlot = String(index);
    const copies = () => stage.querySelectorAll(`[data-edit-slot="${index}"]`);
    if ([...element.children].every(child => child.tagName === 'BR')) {
      slots.push({
        element,
        read: () => readText(original[index]),
        write(value) {
          writeText(original[index], value);
          copies().forEach(copy => {
            if (copy.hasAttribute('data-count')) copy.dataset.editedCount = value;
            writeText(copy, value);
          });
        }
      });
    } else {
      textNodes.forEach(position => slots.push({
        element,
        read: () => clean(original[index].childNodes[position].data),
        write(value) {
          original[index].childNodes[position].data = value || blank;
          copies().forEach(copy => { copy.childNodes[position].data = value || blank; });
        }
      }));
    }
  });

  function addField(label, value, write) {
    const group = document.createElement('label');
    const name = document.createElement('span');
    const field = document.createElement('textarea');
    name.textContent = label;
    field.rows = value.includes('\n') || value.length > 32 ? 2 : 1;
    field.value = value;
    field.addEventListener('input', () => {
      write(field.value);
      window.deck.refreshLabels();
      markEdited();
    });
    group.append(name, field);
    fields.append(group);
  }

  function populate() {
    const number = window.deck?.page;
    if (!number) return;
    const sourcePage = window.deck.sourcePage;
    heading.textContent = `第 ${number} 頁文字`;
    fields.replaceChildren();
    const page = stage.querySelector(`article[data-page="${sourcePage}"]`);
    const originalPage = draft.querySelector(`article[data-page="${sourcePage}"]`);
    for (const [key, label] of [['title', '導覽短標'], ['chapter', '頁首章節名稱'], ['chapterEn', '頁首英文章節名稱']]) {
      if (page.dataset[key] === undefined) continue;
      if (key === 'chapter' && [1, 6, 18].includes(sourcePage)) continue;
      addField(label, originalPage.dataset[key], value => {
        originalPage.dataset[key] = value;
        page.dataset[key] = value;
      });
    }
    const sequence = stage.querySelector('.case-sequence');
    let count = 0;
    for (const slot of slots) {
      const element = slot.element;
      const isVisibleCase = sourcePage >= 22 && sourcePage <= 24 && sequence.contains(element) &&
        !element.closest('[inert]');
      if (!page.contains(element) && !isVisibleCase) continue;
      const label = /^H[1-6]$/.test(element.tagName) ? '標題' :
        element.tagName === 'FIGCAPTION' ? '圖說' : '文字';
      addField(`${++count}. ${label}`, slot.read(), slot.write);
    }
    fields.scrollTop = 0;
  }

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      populate();
      fields.querySelector('textarea')?.focus();
    } else {
      toggle.focus();
    }
  }

  toggle.addEventListener('click', () => setOpen(panel.hidden));
  document.getElementById('close-text-editor').addEventListener('click', () => setOpen(false));
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  });
  document.addEventListener('deck:pagechange', () => {
    if (!panel.hidden) populate();
  });

  download.addEventListener('click', () => {
    const source = '<!doctype html>\n' + comments + draft.outerHTML + '\n';
    const url = URL.createObjectURL(new Blob([source], {type:'text/html;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'index-edited.html';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    window.removeEventListener('beforeunload', warnUnsaved);
    edited = false;
    status.textContent = '已送出下載。請將修訂版放回原簡報資料夾。';
  });
})();
