// Content script for RSI Assist
// Handles insertion of text snippets and floating list rendering via Shadow DOM.

(
	function ()
	{
		if (window.__rsiAssistInitialized)
		{
			return;
		}
		window.__rsiAssistInitialized = true;

		const HOST_ID = 'rsi-assist-floating-host';

		function simulateTabKey(element)
		{
			const keydownEvent = new KeyboardEvent
			(
				'keydown',
				{
					key: 'Tab',
					code: 'Tab',
					keyCode: 9,
					which: 9,
					bubbles: true,
					cancelable: true
				}
			);
			const keypressEvent = new KeyboardEvent
			(
				'keypress',
				{
					key: 'Tab',
					code: 'Tab',
					keyCode: 9,
					which: 9,
					bubbles: true,
					cancelable: true
				}
			);
			const keyupEvent = new KeyboardEvent
			(
				'keyup',
				{
					key: 'Tab',
					code: 'Tab',
					keyCode: 9,
					which: 9,
					bubbles: true,
					cancelable: true
				}
			);

			element.dispatchEvent(keydownEvent);
			element.dispatchEvent(keypressEvent);
			element.dispatchEvent(keyupEvent);
		}

		function handleInputInsertion(activeElement, text)
		{
			const start = activeElement.selectionStart;
			const end = activeElement.selectionEnd;
			const value = activeElement.value;

			activeElement.value = value.substring(0, start) + text + value.substring(end);
			activeElement.selectionStart = activeElement.selectionEnd = start + text.length;

			activeElement.dispatchEvent(new Event('input', { bubbles: true }));
			activeElement.dispatchEvent(new Event('change', { bubbles: true }));
		}

		function handleContentEditableInsertion(text)
		{
			const selection = window.getSelection();
			if (selection.rangeCount <= 0)
			{
				return;
			}

			const range = selection.getRangeAt(0);
			range.deleteContents();
			const textNode = document.createTextNode(text);
			range.insertNode(textNode);
			range.setStartAfter(textNode);
			range.setEndAfter(textNode);
			selection.removeAllRanges();
			selection.addRange(range);
		}

		function insertText(text)
		{
			const activeElement = document.activeElement;
			if (!activeElement)
			{
				return;
			}

			if (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')
			{
				handleInputInsertion(activeElement, text);
			}
			else if (activeElement.isContentEditable)
			{
				handleContentEditableInsertion(text);
			}

			setTimeout
			(
				function handleTabTimeout()
				{
					simulateTabKey(activeElement);
				},
				200
			);
		}

		function removeFloatingList()
		{
			const existingHost = document.getElementById(HOST_ID);
			if (existingHost)
			{
				existingHost.remove();
			}
		}

		function constrainBoxToViewport(targetBox)
		{
			const vw = window.innerWidth;
			const vh = window.innerHeight;
			const rect = targetBox.getBoundingClientRect();

			let currentLeft = rect.left;
			let currentTop = rect.top;
			let currentWidth = rect.width;
			let currentHeight = rect.height;
			let modified = false;

			if (currentWidth > vw)
			{
				currentWidth = vw;
				targetBox.style.width = currentWidth + 'px';
				modified = true;
			}

			if (currentHeight > vh)
			{
				currentHeight = vh;
				targetBox.style.height = currentHeight + 'px';
				modified = true;
			}

			if (currentLeft + currentWidth > vw)
			{
				currentLeft = Math.max(0, vw - currentWidth);
				modified = true;
			}

			if (currentLeft < 0)
			{
				currentLeft = 0;
				modified = true;
			}

			if (currentTop + currentHeight > vh)
			{
				currentTop = Math.max(0, vh - currentHeight);
				modified = true;
			}

			if (currentTop < 0)
			{
				currentTop = 0;
				modified = true;
			}

			if (modified)
			{
				targetBox.style.right = 'auto';
				targetBox.style.left = currentLeft + 'px';
				targetBox.style.top = currentTop + 'px';
			}
		}

		function applySavedPosition(box, savedPos)
		{
			if (!savedPos)
			{
				return;
			}

			if (savedPos.left)
			{
				box.style.left = savedPos.left;
				box.style.right = 'auto';
			}
			if (savedPos.top)
			{
				box.style.top = savedPos.top;
			}
			if (savedPos.width)
			{
				box.style.width = savedPos.width;
			}
			if (savedPos.height)
			{
				box.style.height = savedPos.height;
			}
		}

		function renderFloatingList(snippets, listTitle, savedPos, fontSize)
		{
			removeFloatingList();

			if (!document.body)
			{
				if (document.readyState === 'loading')
				{
					window.addEventListener
					(
						'DOMContentLoaded',
						function handleDOMContentLoaded()
						{
							renderFloatingList(snippets, listTitle, savedPos, fontSize);
						},
						{ once: true }
					);
				}
				else
				{
					setTimeout
					(
						function handleReadyTimeout()
						{
							renderFloatingList(snippets, listTitle, savedPos, fontSize);
						},
						100
					);
				}
				return;
			}

			const parsedSize = typeof fontSize === 'number' ? fontSize : parseInt(fontSize, 10);
			const finalFontSize = (!isNaN(parsedSize) ? parsedSize : 13) + 'px';

			const host = document.createElement('div');
			host.id = HOST_ID;
			document.body.appendChild(host);

			const shadowRoot = host.attachShadow({ mode: 'closed' });

			const style = document.createElement('style');
			style.textContent = `
				.rsi-box {
					position: fixed;
					top: 20px;
					right: 20px;
					width: 480px;
					max-height: 99vh;
					min-width: 280px;
					min-height: 120px;
					background: #ffffff;
					border: 1px solid #cbccd1;
					border-radius: 8px;
					box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
					font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
					font-size: ${finalFontSize};
					z-index: 2147483647;
					box-sizing: border-box;
					display: flex;
					flex-direction: column;
					overflow: hidden;
				}
				.rsi-header {
					background: #0060df;
					color: #ffffff;
					padding: 8px 12px;
					font-weight: 600;
					cursor: grab;
					user-select: none;
					display: flex;
					justify-content: space-between;
					align-items: center;
					border-top-left-radius: 7px;
					border-top-right-radius: 7px;
					flex-shrink: 0;
				}
				.rsi-header:active {
					cursor: grabbing;
				}
				.rsi-title {
					font-size: ${finalFontSize};
					letter-spacing: 0.3px;
				}
				.rsi-controls {
					display: flex;
					gap: 6px;
					align-items: center;
				}
				.rsi-control-btn {
					background: transparent;
					border: none;
					color: #ffffff;
					cursor: pointer;
					font-size: ${finalFontSize};
					font-weight: bold;
					padding: 2px 6px;
					border-radius: 4px;
					line-height: 1;
				}
				.rsi-control-btn:hover {
					background: rgba(255, 255, 255, 0.2);
				}
				.rsi-body {
					padding: 8px;
					overflow-y: auto;
					flex: 1;
					display: flex;
					flex-direction: column;
					flex-wrap: wrap;
					max-height: calc(99vh - 50px);
					gap: 6px;
				}
				.rsi-btn {
					display: block;
					width: calc(50% - 3px);
					white-space: nowrap;
					overflow: hidden;
					text-overflow: ellipsis;
					text-align: left;
					padding: 6px 10px;
					background: #f1f3f5;
					border: 1px solid #dcdfe6;
					border-radius: 4px;
					cursor: pointer;
					font-size: ${finalFontSize};
					color: #24292e;
					box-sizing: border-box;
					transition: background 0.15s ease, border-color 0.15s ease;
				}
				.rsi-btn:hover {
					background: #e2e6ea;
					border-color: #c0c4cc;
				}
				.rsi-resize-handle {
					position: absolute;
					bottom: 0;
					right: 0;
					width: 16px;
					height: 16px;
					cursor: nwse-resize;
					z-index: 10;
					background: linear-gradient(135deg, transparent 50%, #adb5bd 50%, transparent 60%, transparent 70%, #adb5bd 70%, transparent 80%);
					border-bottom-right-radius: 8px;
				}
			`;

			const box = document.createElement('div');
			box.className = 'rsi-box';
			applySavedPosition(box, savedPos);

			const header = document.createElement('div');
			header.className = 'rsi-header';

			const titleSpan = document.createElement('span');
			titleSpan.className = 'rsi-title';
			titleSpan.textContent = 'RSI Assist' + (listTitle ? ' (' + listTitle + ')' : '');

			const controlsContainer = document.createElement('div');
			controlsContainer.className = 'rsi-controls';

			const shadeBtn = document.createElement('button');
			shadeBtn.type = 'button';
			shadeBtn.className = 'rsi-control-btn';
			shadeBtn.textContent = '_';
			shadeBtn.title = 'Minimiser';

			const closeBtn = document.createElement('button');
			closeBtn.type = 'button';
			closeBtn.className = 'rsi-control-btn';
			closeBtn.textContent = '✕';
			closeBtn.title = 'Fermer';

			let isShaded = false;
			let previousHeight = '';

			function saveFloatingPosition()
			{
				const rect = box.getBoundingClientRect();
				const posData = {
					left: box.style.left || rect.left + 'px',
					top: box.style.top || rect.top + 'px',
					width: box.style.width || rect.width + 'px',
					height: isShaded ? (previousHeight || '') : (box.style.height || rect.height + 'px')
				};
				chrome.storage.local.set({ floatingPos: posData });
			}

			shadeBtn.addEventListener
			(
				'mousedown',
				function handleShadeMouseDown(e)
				{
					e.preventDefault();
					e.stopPropagation();
				}
			);

			shadeBtn.addEventListener
			(
				'click',
				function handleShadeClick(e)
				{
					e.preventDefault();
					e.stopPropagation();
					isShaded = !isShaded;
					if (isShaded)
					{
						previousHeight = box.style.height;
						box.style.height = 'auto';
						box.style.minHeight = '0';
						body.style.display = 'none';
						resizeHandle.style.display = 'none';
						shadeBtn.textContent = '□';
						shadeBtn.title = 'Restaurer';
					}
					else
					{
						box.style.height = previousHeight || '';
						box.style.minHeight = '';
						body.style.display = 'flex';
						resizeHandle.style.display = 'block';
						shadeBtn.textContent = '_';
						shadeBtn.title = 'Minimiser';
					}
				}
			);

			closeBtn.addEventListener
			(
				'mousedown',
				function handleCloseMouseDown(e)
				{
					e.preventDefault();
					e.stopPropagation();
				}
			);

			closeBtn.addEventListener
			(
				'click',
				function handleCloseClick(e)
				{
					e.preventDefault();
					e.stopPropagation();
					removeFloatingList();
					try
					{
						chrome.runtime.sendMessage({ action: 'floatingListClosed' });
					}
					catch (err)
					{
						// ignore
					}
				}
			);

			controlsContainer.addEventListener
			(
				'mousedown',
				function handleControlsMouseDown(e)
				{
					e.stopPropagation();
				}
			);

			controlsContainer.appendChild(shadeBtn);
			controlsContainer.appendChild(closeBtn);

			header.appendChild(titleSpan);
			header.appendChild(controlsContainer);

			const body = document.createElement('div');
			body.className = 'rsi-body';

			snippets.forEach
			(
				function appendSnippetButton(snippet)
				{
					const btn = document.createElement('button');
					btn.type = 'button';
					btn.className = 'rsi-btn';
					btn.textContent = snippet;
					btn.title = snippet;

					btn.addEventListener
					(
						'mousedown',
						function handleSnippetMouseDown(e)
						{
							e.preventDefault();
							e.stopPropagation();
							insertText(snippet);
						}
					);

					btn.addEventListener
					(
						'mouseup',
						function handleSnippetMouseUp(e)
						{
							e.preventDefault();
							e.stopPropagation();
						}
					);

					btn.addEventListener
					(
						'click',
						function handleSnippetClick(e)
						{
							e.preventDefault();
							e.stopPropagation();
						}
					);

					body.appendChild(btn);
				}
			);

			const resizeHandle = document.createElement('div');
			resizeHandle.className = 'rsi-resize-handle';

			box.appendChild(header);
			box.appendChild(body);
			box.appendChild(resizeHandle);
			shadowRoot.appendChild(style);
			shadowRoot.appendChild(box);

			constrainBoxToViewport(box);

			function onWindowResize()
			{
				if (!document.contains(host))
				{
					window.removeEventListener('resize', onWindowResize);
					return;
				}

				constrainBoxToViewport(box);
				saveFloatingPosition();
			}
			window.addEventListener('resize', onWindowResize);

			header.addEventListener
			(
				'mousedown',
				function handleHeaderMouseDown(e)
				{
					e.preventDefault();
					const rect = box.getBoundingClientRect();
					const offsetX = e.clientX - rect.left;
					const offsetY = e.clientY - rect.top;

					box.style.right = 'auto';
					box.style.left = rect.left + 'px';
					box.style.top = rect.top + 'px';

					function onMouseMove(moveEvent)
					{
						const newX = moveEvent.clientX - offsetX;
						const newY = moveEvent.clientY - offsetY;
						box.style.left = newX + 'px';
						box.style.top = newY + 'px';
					}

					function onMouseUp()
					{
						window.removeEventListener('mousemove', onMouseMove);
						window.removeEventListener('mouseup', onMouseUp);
						constrainBoxToViewport(box);
						saveFloatingPosition();
					}

					window.addEventListener('mousemove', onMouseMove);
					window.addEventListener('mouseup', onMouseUp);
				}
			);

			resizeHandle.addEventListener
			(
				'mousedown',
				function handleResizeMouseDown(e)
				{
					e.preventDefault();
					e.stopPropagation();
					const startX = e.clientX;
					const startY = e.clientY;
					const startWidth = box.offsetWidth;
					const startHeight = box.offsetHeight;

					const rect = box.getBoundingClientRect();
					box.style.right = 'auto';
					box.style.left = rect.left + 'px';
					box.style.top = rect.top + 'px';
					box.style.width = startWidth + 'px';
					box.style.height = startHeight + 'px';

					function onResizeMove(moveEvent)
					{
						const newWidth = Math.max(280, startWidth + (moveEvent.clientX - startX));
						const newHeight = Math.max(120, startHeight + (moveEvent.clientY - startY));
						box.style.width = newWidth + 'px';
						box.style.height = newHeight + 'px';
					}

					function onResizeUp()
					{
						window.removeEventListener('mousemove', onResizeMove);
						window.removeEventListener('mouseup', onResizeUp);
						constrainBoxToViewport(box);
						saveFloatingPosition();
					}

					window.addEventListener('mousemove', onResizeMove);
					window.addEventListener('mouseup', onResizeUp);
				}
			);
		}

		function handleStorageGetResult(result)
		{
			const snippetLists = result.snippetLists || {};
			let activeListId = result.activeSnippetList;

			if (!activeListId || !snippetLists[activeListId])
			{
				const listIds = Object.keys(snippetLists);
				activeListId = listIds.length > 0 ? listIds[0] : '';
			}

			const snippets = (activeListId && snippetLists[activeListId]) ? snippetLists[activeListId] : [];
			if (snippets.length <= 0)
			{
				return;
			}

			const pos = result.floatingPos;
			const rawFontSize = result.floatingFontSize;
			const numericFontSize = typeof rawFontSize === 'number' ? rawFontSize : parseInt(rawFontSize, 10);
			const fontSize = !isNaN(numericFontSize) ? numericFontSize : 13;

			renderFloatingList(snippets, activeListId, pos, fontSize);
			try
			{
				chrome.runtime.sendMessage({ action: 'floatingListOpened' });
			}
			catch (err)
			{
				// ignore
			}
		}

		function showFloatingList()
		{
			chrome.storage.local.get
			(
				['snippetLists', 'activeSnippetList', 'floatingPos', 'floatingFontSize'],
				handleStorageGetResult
			);
		}

		function handleRuntimeMessage(request, sender, sendResponse)
		{
			if (request.action === 'checkFloatingList')
			{
				sendResponse({ isOpen: !!document.getElementById(HOST_ID) });
				return true;
			}

			if (request.action === 'insertText')
			{
				insertText(request.text);
				return true;
			}

			if (request.action === 'showFloatingList')
			{
				showFloatingList();
				sendResponse({ success: true });
				return true;
			}

			return true;
		}

		function handleStorageChanged(changes, areaName)
		{
			if (areaName === 'local' && document.getElementById(HOST_ID))
			{
				showFloatingList();
			}
		}

		chrome.runtime.onMessage.addListener(handleRuntimeMessage);
		chrome.storage.onChanged.addListener(handleStorageChanged);
	}
)();

