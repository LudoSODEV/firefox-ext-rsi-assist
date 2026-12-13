// Popup script for RSI Assist
// Manages list selection, loading, editing, auto-saving, and deleting snippets.

document.addEventListener
(
	'DOMContentLoaded',
	function handleDOMContentLoaded()
	{
		const listSelector = document.getElementById('list-selector');
		const addListBtn = document.getElementById('add-list-btn');
		const snippetsListElement = document.getElementById('snippets-list');
		const configBtn = document.getElementById('config-btn');
		const addBtn = document.getElementById('add-btn');
		const clearBtn = document.getElementById('clear-btn');
		const statusElement = document.getElementById('status');

		let snippetLists = {};
		let currentListId = '';
		let saveTimeout = null;
		let draggedItem = null;

		function handleScriptInjectionResult()
		{
			if (chrome.runtime.lastError)
			{
				console.log('Script injection note:', chrome.runtime.lastError.message);
			}
		}

		function handleTabsQueryResult(tabs)
		{
			if (tabs.length <= 0 || !tabs[0].id)
			{
				return;
			}

			chrome.scripting.executeScript
			(
				{
					target: { tabId: tabs[0].id },
					files: ['content.js']
				},
				handleScriptInjectionResult
			);
		}

		// Ensure content script is injected in active tab
		chrome.tabs.query({ active: true, currentWindow: true }, handleTabsQueryResult);

		function handleConfigClick()
		{
			if (chrome.runtime.openOptionsPage)
			{
				chrome.runtime.openOptionsPage();
				return;
			}

			window.open(chrome.runtime.getURL('options.html'));
		}

		configBtn.addEventListener('click', handleConfigClick);

		function triggerAutoSave()
		{
			if (!currentListId)
			{
				return;
			}

			if (saveTimeout)
			{
				clearTimeout(saveTimeout);
			}

			saveTimeout = setTimeout
			(
				function executeAutoSave()
				{
					const inputs = snippetsListElement.querySelectorAll('input[type="text"]');
					const snippets = [];

					inputs.forEach
					(
						function processSnippetInput(input)
						{
							const trimmed = input.value.trim();
							if (trimmed.length > 0)
							{
								snippets.push(trimmed);
							}
						}
					);

					if (!snippetLists[currentListId])
					{
						snippetLists[currentListId] = [];
					}
					snippetLists[currentListId] = snippets;

					chrome.storage.local.set
					(
						{ snippetLists: snippetLists },
						function handleStorageSetAfterAutoSave()
						{
							showStatus('Modifications enregistrées');
						}
					);
				},
				300
			);
		}

		function migrateOldPopupFlatKeys(result)
		{
			snippetLists = result.snippetLists || {};

			if (Object.keys(snippetLists).length > 0)
			{
				return;
			}

			const ignoredKeys = new Set
			([
				'activeSnippetList',
				'floatingPos',
				'floatingFontSize'
			]);

			const oldKeys = Object.keys(result).filter
			(
				function filterOldPopupKey(k)
				{
					return !ignoredKeys.has(k);
				}
			);

			oldKeys.forEach
			(
				function processOldPopupKey(key)
				{
					if (Array.isArray(result[key]))
					{
						snippetLists[key] = result[key];
					}
				}
			);
		}

		function handleStorageGetResult(result)
		{
			migrateOldPopupFlatKeys(result);

			if (Object.keys(snippetLists).length === 0)
			{
				snippetLists['Défaut'] = [];
			}

			const listIds = Object.keys(snippetLists);
			currentListId = result.activeSnippetList;
			if (!currentListId || !snippetLists[currentListId])
			{
				currentListId = listIds[0];
			}

			populateListSelector();
			renderSnippets();
		}

		function loadData()
		{
			chrome.storage.local.get(['snippetLists', 'activeSnippetList'], handleStorageGetResult);
		}

		function populateListSelector()
		{
			listSelector.innerHTML = '';
			const listIds = Object.keys(snippetLists);

			listIds.forEach
			(
				function appendSelectorOption(listId)
				{
					const option = document.createElement('option');
					option.value = listId;
					option.textContent = listId;
					if (listId === currentListId)
					{
						option.selected = true;
					}
					listSelector.appendChild(option);
				}
			);
		}

		function handleListSelectorChange()
		{
			currentListId = listSelector.value;
			chrome.storage.local.set
			(
				{ activeSnippetList: currentListId },
				function handleStorageSetAfterSelectorChange()
				{
					renderSnippets();
					showStatus('Liste changée : ' + currentListId);
				}
			);
		}

		listSelector.addEventListener('change', handleListSelectorChange);

		function handleAddListStorageSet(trimmed)
		{
			populateListSelector();
			renderSnippets();
			showStatus('Liste créée : ' + trimmed);
		}

		function handleAddListClick()
		{
			const newName = prompt('Entrez le nom de la nouvelle liste de snippets :');
			if (!newName)
			{
				return;
			}

			const trimmed = newName.trim();
			if (!trimmed)
			{
				return;
			}

			if (snippetLists[trimmed])
			{
				alert('Une liste avec ce nom existe déjà.');
				return;
			}

			snippetLists[trimmed] = [];
			currentListId = trimmed;

			chrome.storage.local.set
			(
				{
					snippetLists: snippetLists,
					activeSnippetList: currentListId
				},
				function handleStorageAfterAddList()
				{
					handleAddListStorageSet(trimmed);
				}
			);
		}

		addListBtn.addEventListener('click', handleAddListClick);

		function addSnippetInput(value, saveOnChange = true)
		{
			const container = document.createElement('div');
			container.className = 'snippet-container';
			container.draggable = true;

			const handle = document.createElement('span');
			handle.className = 'snippet-handle';
			handle.textContent = '☰';
			handle.title = 'Glisser pour réordonner';

			const input = document.createElement('input');
			input.type = 'text';
			input.value = value;
			input.placeholder = 'Entrez votre texte...';

			const deleteBtn = document.createElement('button');
			deleteBtn.type = 'button';
			deleteBtn.className = 'btn-danger';
			deleteBtn.textContent = '✕';
			deleteBtn.title = 'Supprimer';

			deleteBtn.addEventListener
			(
				'click',
				function handleDeleteSnippetClick()
				{
					container.remove();
					triggerAutoSave();
				}
			);

			container.addEventListener
			(
				'dragstart',
				function handleDragStart(e)
				{
					if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')
					{
						e.preventDefault();
						return;
					}
					draggedItem = container;
					container.classList.add('dragging');
					e.dataTransfer.effectAllowed = 'move';
					e.dataTransfer.setData('text/plain', '');
				}
			);

			container.addEventListener
			(
				'dragend',
				function handleDragEnd()
				{
					container.classList.remove('dragging');
					snippetsListElement.querySelectorAll('.snippet-container').forEach
					(
						function removeDragOver(c)
						{
							c.classList.remove('drag-over');
						}
					);
					draggedItem = null;
					triggerAutoSave();
				}
			);

			container.addEventListener
			(
				'dragover',
				function handleDragOver(e)
				{
					e.preventDefault();
					e.dataTransfer.dropEffect = 'move';
					container.classList.add('drag-over');
					if (!draggedItem || draggedItem === container)
					{
						return;
					}

					const rect = container.getBoundingClientRect();
					const midpoint = rect.top + rect.height / 2;
					if (e.clientY < midpoint)
					{
						snippetsListElement.insertBefore(draggedItem, container);
					}
					else
					{
						snippetsListElement.insertBefore(draggedItem, container.nextSibling);
					}
				}
			);

			container.addEventListener
			(
				'dragleave',
				function handleDragLeave()
				{
					container.classList.remove('drag-over');
				}
			);

			container.addEventListener
			(
				'drop',
				function handleDrop(e)
				{
					e.preventDefault();
					container.classList.remove('drag-over');
					triggerAutoSave();
				}
			);

			container.appendChild(handle);
			container.appendChild(input);
			container.appendChild(deleteBtn);
			snippetsListElement.appendChild(container);

			if (saveOnChange)
			{
				triggerAutoSave();
			}
		}

		function renderSnippets()
		{
			snippetsListElement.innerHTML = '';
			const snippets = snippetLists[currentListId] || [];

			if (snippets.length === 0)
			{
				addSnippetInput('', false);
				return;
			}

			snippets.forEach
			(
				function appendSnippet(snippet)
				{
					addSnippetInput(snippet, false);
				}
			);
		}

		snippetsListElement.addEventListener('input', triggerAutoSave);

		function handleAddClick()
		{
			addSnippetInput('');
		}

		addBtn.addEventListener('click', handleAddClick);

		function handleClearStorageSet()
		{
			snippetsListElement.innerHTML = '';
			addSnippetInput('', false);
			showStatus('Liste vidée avec succès !');
		}

		function handleClearClick()
		{
			if (!currentListId)
			{
				return;
			}

			if (!confirm('Voulez-vous vraiment vider la liste "' + currentListId + '" ?'))
			{
				return;
			}

			snippetLists[currentListId] = [];
			chrome.storage.local.set
			(
				{ snippetLists: snippetLists },
				function handleStorageAfterClear()
				{
					handleClearStorageSet();
				}
			);
		}

		clearBtn.addEventListener('click', handleClearClick);

		function showStatus(message)
		{
			statusElement.textContent = message;
			setTimeout
			(
				function clearStatusTimeout()
				{
					statusElement.textContent = '';
				},
				2000
			);
		}

		loadData();
	}
);

