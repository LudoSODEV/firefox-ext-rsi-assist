// Popup script for RSI Assist
// Manages list selection, loading, editing, auto-saving, and deleting snippets.

document.addEventListener
(
	'DOMContentLoaded',
	function ()
	{
		const listSelector = document.getElementById('list-selector');
		const addListBtn = document.getElementById('add-list-btn');
		const snippetsListElement = document.getElementById('snippets-list');
		const floatingToggleBtn = document.getElementById('floating-toggle-btn');
		const configBtn = document.getElementById('config-btn');
		const addBtn = document.getElementById('add-btn');
		const clearBtn = document.getElementById('clear-btn');
		const statusElement = document.getElementById('status');

		let snippetLists = {};
		let currentListId = '';
		let floatingEnabledState = false;
		let saveTimeout = null;
		let draggedItem = null;

		// Ensure content script is injected in active tab
		chrome.tabs.query
		(
			{ active: true, currentWindow: true },
			function (tabs)
			{
				if (tabs.length > 0 && tabs[0].id)
				{
					chrome.scripting.executeScript
					(
						{
							target: { tabId: tabs[0].id },
							files: ['content.js']
						},
						function ()
						{
							if (chrome.runtime.lastError)
							{
								console.log('Script injection note:', chrome.runtime.lastError.message);
							}
						}
					);
				}
			}
		);

		function updateFloatingToggleUI(enabled)
		{
			floatingEnabledState = enabled;
			if (enabled)
			{
				floatingToggleBtn.textContent = 'Flottante : On';
				floatingToggleBtn.style.backgroundColor = '#28a745';
				floatingToggleBtn.style.color = 'white';
			}
			else
			{
				floatingToggleBtn.textContent = 'Flottante : Off';
				floatingToggleBtn.style.backgroundColor = '';
				floatingToggleBtn.style.color = '';
			}
		}

		floatingToggleBtn.addEventListener
		(
			'click',
			function ()
			{
				const newState = !floatingEnabledState;
				updateFloatingToggleUI(newState);

				chrome.storage.local.set
				(
					{ floatingList: newState },
					function ()
					{
						showStatus(newState ? 'Liste flottante activée' : 'Liste flottante désactivée');
					}
				);
			}
		);

		configBtn.addEventListener
		(
			'click',
			function ()
			{
				if (chrome.runtime.openOptionsPage)
				{
					chrome.runtime.openOptionsPage();
				}
				else
				{
					window.open(chrome.runtime.getURL('options.html'));
				}
			}
		);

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
				function ()
				{
					const inputs = snippetsListElement.querySelectorAll('input[type="text"]');
					const snippets = [];

					inputs.forEach
					(
						function (input)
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
						function ()
						{
							showStatus('Modifications enregistrées');
						}
					);
				},
				300
			);
		}

		function loadData()
		{
			chrome.storage.local.get
			(
				['snippetLists', 'activeSnippetList', 'floatingList'],
				function (result)
				{
					snippetLists = result.snippetLists || {};

					// Migrate old flat domain keys if snippetLists is empty
					if (Object.keys(snippetLists).length === 0)
					{
						const oldKeys = Object.keys(result).filter(k => k !== 'activeSnippetList' && k !== 'floatingList' && k !== 'floatingPos' && k !== 'floatingFontSize');
						oldKeys.forEach
						(
							function (key)
							{
								if (Array.isArray(result[key]))
								{
									snippetLists[key] = result[key];
								}
							}
						);
					}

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

					floatingEnabledState = !!result.floatingList;
					updateFloatingToggleUI(floatingEnabledState);

					populateListSelector();
					renderSnippets();
				}
			);
		}

		function populateListSelector()
		{
			listSelector.innerHTML = '';
			const listIds = Object.keys(snippetLists);

			listIds.forEach
			(
				function (listId)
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

		listSelector.addEventListener
		(
			'change',
			function ()
			{
				currentListId = listSelector.value;
				chrome.storage.local.set
				(
					{ activeSnippetList: currentListId },
					function ()
					{
						renderSnippets();
						showStatus('Liste changée : ' + currentListId);
					}
				);
			}
		);

		addListBtn.addEventListener
		(
			'click',
			function ()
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
					function ()
					{
						populateListSelector();
						renderSnippets();
						showStatus('Liste créée : ' + trimmed);
					}
				);
			}
		);

		function renderSnippets()
		{
			snippetsListElement.innerHTML = '';
			const snippets = snippetLists[currentListId] || [];

			if (snippets.length === 0)
			{
				addSnippetInput('', false);
			}
			else
			{
				snippets.forEach
				(
					function (snippet)
					{
						addSnippetInput(snippet, false);
					}
				);
			}
		}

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
				function ()
				{
					container.remove();
					triggerAutoSave();
				}
			);

			container.addEventListener
			(
				'dragstart',
				function (e)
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
				function ()
				{
					container.classList.remove('dragging');
					snippetsListElement.querySelectorAll('.snippet-container').forEach
					(
						function (c)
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
				function (e)
				{
					e.preventDefault();
					e.dataTransfer.dropEffect = 'move';
					container.classList.add('drag-over');
					if (draggedItem && draggedItem !== container)
					{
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
				}
			);

			container.addEventListener
			(
				'dragleave',
				function ()
				{
					container.classList.remove('drag-over');
				}
			);

			container.addEventListener
			(
				'drop',
				function (e)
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

		snippetsListElement.addEventListener
		(
			'input',
			function ()
			{
				triggerAutoSave();
			}
		);

		addBtn.addEventListener
		(
			'click',
			function ()
			{
				addSnippetInput('');
			}
		);

		clearBtn.addEventListener
		(
			'click',
			function ()
			{
				if (!currentListId)
				{
					return;
				}

				if (confirm('Voulez-vous vraiment vider la liste "' + currentListId + '" ?'))
				{
					snippetLists[currentListId] = [];
					chrome.storage.local.set
					(
						{ snippetLists: snippetLists },
						function ()
						{
							snippetsListElement.innerHTML = '';
							addSnippetInput('', false);
							showStatus('Liste vidée avec succès !');
						}
					);
				}
			}
		);

		function showStatus(message)
		{
			statusElement.textContent = message;
			setTimeout
			(
				function ()
				{
					statusElement.textContent = '';
				},
				2000
			);
		}

		loadData();
	}
);
