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
					files: ['storage.js', 'content.js']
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
					const snippets = SnippetEditor.extractSnippets(snippetsListElement);

					if (!snippetLists[currentListId])
					{
						snippetLists[currentListId] = [];
					}
					snippetLists[currentListId] = snippets;

					Storage.set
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

		function handleStorageLoaded(loadedLists, activeList)
		{
			snippetLists = loadedLists;
			const listIds = Object.keys(snippetLists);
			currentListId = activeList;
			if (!currentListId || !snippetLists[currentListId])
			{
				currentListId = listIds[0];
			}

			populateListSelector();
			renderSnippets();
		}

		function loadData()
		{
			Storage.loadSnippetLists(handleStorageLoaded);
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
			Storage.set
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

			Storage.set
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

		function addSnippetInput(value = '', saveOnChange = true)
		{
			const container = SnippetEditor.createSnippetContainer(value, triggerAutoSave, triggerAutoSave);
			snippetsListElement.appendChild(container);

			if (saveOnChange)
			{
				triggerAutoSave();
			}
		}

		function renderSnippets()
		{
			const snippets = snippetLists[currentListId] || [];
			SnippetEditor.renderSnippets(snippetsListElement, snippets, triggerAutoSave, triggerAutoSave);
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
			Storage.set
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
