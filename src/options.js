// Options script for RSI Assist - Full configuration page

document.addEventListener
(
	'DOMContentLoaded',
	function handleDOMContentLoaded()
	{
		const exportBtn = document.getElementById('export-btn');
		const importBtn = document.getElementById('import-btn');
		const importFile = document.getElementById('import-file');
		const statusElement = document.getElementById('status');
		const listsListElement = document.getElementById('lists-list');
		const addListBtn = document.getElementById('add-list-btn');
		const fontSizeSlider = document.getElementById('font-size-slider');
		const fontSizeValue = document.getElementById('font-size-value');
		const fontSizePreview = document.getElementById('font-size-preview');
		const prefStatusElement = document.getElementById('pref-status');

		let snippetLists = {};
		let activeSnippetList = '';

		function showStatus(message)
		{
			statusElement.textContent = message;
			setTimeout
			(
				function clearStatusTimeout()
				{
					statusElement.textContent = '';
				},
				3000
			);
		}

		function showPrefStatus(message)
		{
			prefStatusElement.textContent = message;
			setTimeout
			(
				function clearPrefStatusTimeout()
				{
					prefStatusElement.textContent = '';
				},
				3000
			);
		}

		function applyFontSize(size)
		{
			const numericVal = typeof size === 'number' ? size : parseInt(size, 10);
			if (isNaN(numericVal))
			{
				return;
			}

			fontSizeSlider.value = numericVal;
			fontSizeValue.textContent = numericVal + 'px';
			fontSizePreview.style.fontSize = numericVal + 'px';
		}

		function handlePreferencesGet(result)
		{
			if (result.floatingFontSize !== undefined)
			{
				applyFontSize(result.floatingFontSize);
			}
		}

		function loadPreferences()
		{
			chrome.storage.local.get(['floatingFontSize'], handlePreferencesGet);
		}

		function handleFontSizeInput()
		{
			const val = parseInt(fontSizeSlider.value, 10);
			applyFontSize(val);
			chrome.storage.local.set
			(
				{ floatingFontSize: val },
				function handleFontSizeSet()
				{
					showPrefStatus('Taille du texte enregistrée !');
				}
			);
		}

		function setupFontSizeListener()
		{
			fontSizeSlider.addEventListener('input', handleFontSizeInput);
		}

		function handleListStorageSet(listId)
		{
			loadAllData();
			showStatus('Liste supprimée : ' + listId);
		}

		function deleteList(listId)
		{
			if (!confirm('Voulez-vous vraiment supprimer la liste "' + listId + '" ?'))
			{
				return;
			}

			delete snippetLists[listId];
			const listIds = Object.keys(snippetLists);
			if (activeSnippetList === listId)
			{
				activeSnippetList = listIds.length > 0 ? listIds[0] : '';
			}

			chrome.storage.local.set
			(
				{
					snippetLists: snippetLists,
					activeSnippetList: activeSnippetList
				},
				function handleStorageAfterDelete()
				{
					handleListStorageSet(listId);
				}
			);
		}

		function handleRenameStorageSet(trimmed)
		{
			loadAllData();
			showStatus('Liste renommée en : ' + trimmed);
		}

		function renameList(oldId)
		{
			const newName = prompt('Entrez le nouveau nom (ID) pour la liste "' + oldId + '" :', oldId);
			if (!newName)
			{
				return;
			}

			const trimmed = newName.trim();
			if (!trimmed || trimmed === oldId)
			{
				return;
			}

			if (snippetLists[trimmed])
			{
				alert('Une liste avec ce nom existe déjà.');
				return;
			}

			snippetLists[trimmed] = snippetLists[oldId];
			delete snippetLists[oldId];

			if (activeSnippetList === oldId)
			{
				activeSnippetList = trimmed;
			}

			chrome.storage.local.set
			(
				{
					snippetLists: snippetLists,
					activeSnippetList: activeSnippetList
				},
				function handleStorageAfterRename()
				{
					handleRenameStorageSet(trimmed);
				}
			);
		}

		function createListTableRow(listId, snippets)
		{
			const tr = document.createElement('tr');

			const tdId = document.createElement('td');
			tdId.style.fontWeight = '500';
			tdId.textContent = listId;
			if (listId === activeSnippetList)
			{
				tdId.textContent += ' (Active)';
				tdId.style.color = '#0060df';
			}

			const tdSnippets = document.createElement('td');
			tdSnippets.textContent = snippets.join(', ');

			const tdActions = document.createElement('td');
			tdActions.style.display = 'flex';
			tdActions.style.gap = '8px';
			tdActions.style.flexWrap = 'wrap';

			const editBtn = document.createElement('button');
			editBtn.type = 'button';
			editBtn.className = 'btn-primary';
			editBtn.textContent = 'Modifier';
			editBtn.style.padding = '4px 8px';
			editBtn.style.fontSize = '12px';

			const renameBtn = document.createElement('button');
			renameBtn.type = 'button';
			renameBtn.className = 'btn-secondary';
			renameBtn.textContent = 'Renommer';
			renameBtn.style.padding = '4px 8px';
			renameBtn.style.fontSize = '12px';
			renameBtn.addEventListener
			(
				'click',
				function handleRenameClick()
				{
					renameList(listId);
				}
			);

			const deleteBtn = document.createElement('button');
			deleteBtn.type = 'button';
			deleteBtn.className = 'btn-danger';
			deleteBtn.textContent = 'Supprimer';
			deleteBtn.style.padding = '4px 8px';
			deleteBtn.style.fontSize = '12px';
			deleteBtn.addEventListener
			(
				'click',
				function handleDeleteClick()
				{
					deleteList(listId);
				}
			);

			tdActions.appendChild(editBtn);
			tdActions.appendChild(renameBtn);
			tdActions.appendChild(deleteBtn);

			tr.appendChild(tdId);
			tr.appendChild(tdSnippets);
			tr.appendChild(tdActions);

			const detailTr = document.createElement('tr');
			detailTr.style.display = 'none';
			const detailTd = document.createElement('td');
			detailTd.colSpan = 3;
			detailTd.style.background = '#f8f9fa';
			detailTd.style.padding = '12px';

			const editorWrapper = document.createElement('div');
			editorWrapper.style.maxWidth = '600px';

			const snippetsListDiv = document.createElement('div');
			snippetsListDiv.style.marginBottom = '8px';

			const addSnippetBtn = document.createElement('button');
			addSnippetBtn.type = 'button';
			addSnippetBtn.className = 'btn-secondary';
			addSnippetBtn.textContent = '+ Ajouter un snippet';
			addSnippetBtn.style.fontSize = '12px';
			addSnippetBtn.style.padding = '4px 8px';

			editorWrapper.appendChild(snippetsListDiv);
			editorWrapper.appendChild(addSnippetBtn);
			detailTd.appendChild(editorWrapper);
			detailTr.appendChild(detailTd);

			let isExpanded = false;
			let draggedItem = null;
			let saveTimeout = null;

			function triggerAutoSave()
			{
				if (saveTimeout)
				{
					clearTimeout(saveTimeout);
				}

				saveTimeout = setTimeout
				(
					function executeAutoSave()
					{
						const inputs = snippetsListDiv.querySelectorAll('input[type="text"]');
						const updatedSnippets = [];
						inputs.forEach
						(
							function processSnippetInput(input)
							{
								const trimmed = input.value.trim();
								if (trimmed.length > 0)
								{
									updatedSnippets.push(trimmed);
								}
							}
						);

						snippetLists[listId] = updatedSnippets;
						tdSnippets.textContent = updatedSnippets.join(', ');

						chrome.storage.local.set
						(
							{ snippetLists: snippetLists },
							function handleAutoSaveSet()
							{
								showStatus('Liste "' + listId + '" mise à jour');
							}
						);
					},
					300
				);
			}

			function addEditorSnippetInput(value)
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

				const removeBtn = document.createElement('button');
				removeBtn.type = 'button';
				removeBtn.className = 'btn-danger';
				removeBtn.textContent = '✕';
				removeBtn.title = 'Supprimer';
				removeBtn.style.padding = '4px 8px';
				removeBtn.style.fontSize = '12px';

				removeBtn.addEventListener
				(
					'click',
					function handleRemoveSnippetClick()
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
						snippetsListDiv.querySelectorAll('.snippet-container').forEach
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
							snippetsListDiv.insertBefore(draggedItem, container);
						}
						else
						{
							snippetsListDiv.insertBefore(draggedItem, container.nextSibling);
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
				container.appendChild(removeBtn);
				snippetsListDiv.appendChild(container);
			}

			function renderEditorSnippets()
			{
				snippetsListDiv.innerHTML = '';
				const currentSnippets = snippetLists[listId] || [];

				if (currentSnippets.length === 0)
				{
					addEditorSnippetInput('');
					return;
				}

				currentSnippets.forEach
				(
					function appendEditorInput(snippetVal)
					{
						addEditorSnippetInput(snippetVal);
					}
				);
			}

			snippetsListDiv.addEventListener('input', triggerAutoSave);

			addSnippetBtn.addEventListener
			(
				'click',
				function handleAddSnippetClick()
				{
					addEditorSnippetInput('');
					triggerAutoSave();
				}
			);

			editBtn.addEventListener
			(
				'click',
				function handleEditClick()
				{
					isExpanded = !isExpanded;
					if (isExpanded)
					{
						detailTr.style.display = '';
						editBtn.textContent = 'Fermer';
						renderEditorSnippets();
						return;
					}

					detailTr.style.display = 'none';
					editBtn.textContent = 'Modifier';
				}
			);

			const fragment = document.createDocumentFragment();
			fragment.appendChild(tr);
			fragment.appendChild(detailTr);
			return fragment;
		}

		function renderListsTable()
		{
			listsListElement.innerHTML = '';
			const listIds = Object.keys(snippetLists);

			if (listIds.length === 0)
			{
				listsListElement.innerHTML = '<p>Aucune liste de snippets configurée pour le moment.</p>';
				return;
			}

			const table = document.createElement('table');
			const thead = document.createElement('thead');
			thead.innerHTML = '<tr><th>ID de la liste</th><th>Snippets</th><th>Actions</th></tr>';
			table.appendChild(thead);

			const tbody = document.createElement('tbody');
			listIds.forEach
			(
				function appendTableRow(listId)
				{
					const snippets = snippetLists[listId] || [];
					const rowFragment = createListTableRow(listId, snippets);
					tbody.appendChild(rowFragment);
				}
			);

			table.appendChild(tbody);
			listsListElement.appendChild(table);
		}

		function handleAddListStorageSet(trimmed)
		{
			loadAllData();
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
			if (!activeSnippetList)
			{
				activeSnippetList = trimmed;
			}

			chrome.storage.local.set
			(
				{
					snippetLists: snippetLists,
					activeSnippetList: activeSnippetList
				},
				function handleStorageAfterAddList()
				{
					handleAddListStorageSet(trimmed);
				}
			);
		}

		addListBtn.addEventListener('click', handleAddListClick);

		function migrateOldFlatKeys(items)
		{
			snippetLists = items.snippetLists || {};

			if (Object.keys(snippetLists).length > 0)
			{
				return;
			}

			const ignoredKeys = new Set
			([
				'activeSnippetList',
				'floatingList',
				'floatingPos',
				'floatingFontSize'
			]);

			const oldKeys = Object.keys(items).filter
			(
				function filterOldKey(k)
				{
					return !ignoredKeys.has(k) && !k.startsWith('floatingList_') && !k.startsWith('floatingPos_');
				}
			);

			oldKeys.forEach
			(
				function processOldKey(key)
				{
					if (Array.isArray(items[key]))
					{
						snippetLists[key] = items[key];
					}
				}
			);
		}

		function handleLoadAllData(items)
		{
			migrateOldFlatKeys(items);
			activeSnippetList = items.activeSnippetList || Object.keys(snippetLists)[0] || '';
			renderListsTable();
		}

		function loadAllData()
		{
			chrome.storage.local.get(null, handleLoadAllData);
		}

		function handleExportClick()
		{
			chrome.storage.local.get
			(
				null,
				function handleExportStorageGet(items)
				{
					const exportData = {
						snippetLists: items.snippetLists || snippetLists,
						activeSnippetList: items.activeSnippetList || activeSnippetList,
						floatingList: !!items.floatingList,
						floatingPos: items.floatingPos || null,
						floatingFontSize: parseInt(items.floatingFontSize, 10) || 13
					};

					const dataStr = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportData, null, 2));
					const downloadAnchor = document.createElement('a');
					downloadAnchor.setAttribute('href', dataStr);
					downloadAnchor.setAttribute('download', 'rsi-assist-backup-' + new Date().toISOString().slice(0, 10) + '.json');
					document.body.appendChild(downloadAnchor);
					downloadAnchor.click();
					downloadAnchor.remove();
					showStatus('Export de toutes les données réussi !');
				}
			);
		}

		function setupExportListener()
		{
			exportBtn.addEventListener('click', handleExportClick);
		}

		function handleImportFileChange(e)
		{
			const file = e.target.files[0];
			if (!file)
			{
				return;
			}

			const reader = new FileReader();
			reader.onload = function handleFileReaderLoad(event)
			{
				try
				{
					const parsed = JSON.parse(event.target.result);
					if (!parsed || typeof parsed !== 'object')
					{
						throw new Error('Format JSON invalide');
					}

					const newStorageData = {};
					if (parsed.snippetLists && typeof parsed.snippetLists === 'object')
					{
						newStorageData.snippetLists = parsed.snippetLists;
					}
					else if (parsed.local && typeof parsed.local === 'object')
					{
						const lists = {};
						Object.keys(parsed.local).forEach
						(
							function processLocalKey(key)
							{
								if (parsed.local[key].snippets && Array.isArray(parsed.local[key].snippets))
								{
									lists[key] = parsed.local[key].snippets;
								}
							}
						);
						newStorageData.snippetLists = lists;
					}

					if (parsed.activeSnippetList)
					{
						newStorageData.activeSnippetList = parsed.activeSnippetList;
					}
					if (typeof parsed.floatingList === 'boolean')
					{
						newStorageData.floatingList = parsed.floatingList;
					}
					if (parsed.floatingPos)
					{
						newStorageData.floatingPos = parsed.floatingPos;
					}
					if (parsed.global && parsed.global.floatingFontSize)
					{
						newStorageData.floatingFontSize = parseInt(parsed.global.floatingFontSize, 10);
					}
					else if (parsed.floatingFontSize)
					{
						newStorageData.floatingFontSize = parseInt(parsed.floatingFontSize, 10);
					}

					chrome.storage.local.clear
					(
						function handleStorageClear()
						{
							chrome.storage.local.set
							(
								newStorageData,
								function handleStorageSetAfterImport()
								{
									loadAllData();
									loadPreferences();
									showStatus('Importation réussie !');
									importFile.value = '';
								}
							);
						}
					);
				}
				catch (error)
				{
					console.error('Error importing JSON:', error);
					showStatus('Erreur lors de l\'importation (fichier JSON invalide)');
					importFile.value = '';
				}
			};
			reader.readAsText(file);
		}

		function setupImportListener()
		{
			importBtn.addEventListener
			(
				'click',
				function handleImportClick()
				{
					importFile.click();
				}
			);

			importFile.addEventListener('change', handleImportFileChange);
		}

		loadPreferences();
		setupFontSizeListener();
		setupExportListener();
		setupImportListener();
		loadAllData();
	}
);

