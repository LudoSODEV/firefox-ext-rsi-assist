// Background script for RSI Assist
// Manages context menus and text insertion routing based on the active snippet list.

const CONTEXT_MENU_PARENT_ID = 'rsi-assist-parent';

// Initialize context menu and action popup on install or startup
chrome.runtime.onInstalled.addListener
(
	function ()
	{
		chrome.contextMenus.create
		(
			{
				id: CONTEXT_MENU_PARENT_ID,
				title: 'RSI Assist',
				contexts: ['editable']
			}
		);
		updateContextMenus();
		updateActionPopup();
	}
);

// Also update action popup on startup
updateActionPopup();

// Update context menus and action popup when tab changes or activates
chrome.tabs.onActivated.addListener
(
	function (activeInfo)
	{
		updateContextMenus();
		updateActionPopup();
	}
);

chrome.tabs.onUpdated.addListener
(
	function (tabId, changeInfo, tab)
	{
		if (changeInfo.status === 'complete' && tab.active)
		{
			updateContextMenus();
			updateActionPopup();
		}
	}
);

function updateActionPopup()
{
	chrome.storage.local.get
	(
		['floatingList'],
		function (result)
		{
			const isFloating = !!result.floatingList;
			if (isFloating)
			{
				chrome.action.setPopup({ popup: '' });
			}
			else
			{
				chrome.action.setPopup({ popup: 'popup.html' });
			}
		}
	);
}

// Handle toolbar icon click when floating list is active (popup is disabled)
chrome.action.onClicked.addListener
(
	function (tab)
	{
		if (tab && tab.id)
		{
			chrome.storage.local.get
			(
				['floatingList'],
				function (result)
				{
					if (result.floatingList)
					{
						chrome.scripting.executeScript
						(
							{
								target: { tabId: tab.id },
								files: ['content.js']
							},
							function ()
							{
								if (chrome.runtime.lastError)
								{
									console.log('Script injection note:', chrome.runtime.lastError.message);
								}
								chrome.tabs.sendMessage
								(
									tab.id,
									{
										action: 'showFloatingList'
									}
								);
							}
						);
					}
				}
			);
		}
	}
);

// Function to update context menu items for the active snippet list
function updateContextMenus()
{
	chrome.storage.local.get
	(
		['snippetLists', 'activeSnippetList'],
		function (result)
		{
			const snippetLists = result.snippetLists || {};
			let activeListId = result.activeSnippetList;

			if (!activeListId || !snippetLists[activeListId])
			{
				const listIds = Object.keys(snippetLists);
				activeListId = listIds.length > 0 ? listIds[0] : '';
			}

			const snippets = (activeListId && snippetLists[activeListId]) ? snippetLists[activeListId] : [];

			chrome.contextMenus.removeAll
			(
				function ()
				{
					// Recreate parent
					chrome.contextMenus.create
					(
						{
							id: CONTEXT_MENU_PARENT_ID,
							title: 'RSI Assist' + (activeListId ? ' (' + activeListId + ')' : ''),
							contexts: ['editable']
						}
					);

					if (snippets.length === 0)
					{
						chrome.contextMenus.create
						(
							{
								id: 'rsi-assist-empty',
								parentId: CONTEXT_MENU_PARENT_ID,
								title: 'Aucun texte configuré',
								contexts: ['editable'],
								enabled: false
							}
						);
					}
					else
					{
						snippets.forEach
						(
							function (snippet, index)
							{
								const displayTitle = snippet.length > 30 ? snippet.substring(0, 27) + '...' : snippet;
								chrome.contextMenus.create
								(
									{
										id: 'rsi-assist-snippet-' + index,
										parentId: CONTEXT_MENU_PARENT_ID,
										title: displayTitle,
										contexts: ['editable']
									}
								);
							}
						);
					}
				}
			);
		}
	);
}

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener
(
	function (info, tab)
	{
		if (info.menuItemId.toString().startsWith('rsi-assist-snippet-'))
		{
			const indexStr = info.menuItemId.toString().replace('rsi-assist-snippet-', '');
			const index = parseInt(indexStr, 10);

			if (tab && tab.id)
			{
				chrome.storage.local.get
				(
					['snippetLists', 'activeSnippetList'],
					function (result)
					{
						const snippetLists = result.snippetLists || {};
						let activeListId = result.activeSnippetList;

						if (!activeListId || !snippetLists[activeListId])
						{
							const listIds = Object.keys(snippetLists);
							activeListId = listIds.length > 0 ? listIds[0] : '';
						}

						const snippets = (activeListId && snippetLists[activeListId]) ? snippetLists[activeListId] : [];

						if (snippets[index] !== undefined && tab.id)
						{
							chrome.scripting.executeScript
							(
								{
									target: { tabId: tab.id },
									files: ['content.js']
								},
								function ()
								{
									if (chrome.runtime.lastError)
									{
										console.log('Script injection note:', chrome.runtime.lastError.message);
									}
									chrome.tabs.sendMessage
									(
										tab.id,
										{
											action: 'insertText',
											text: snippets[index]
										}
									);
								}
							);
						}
					}
				);
			}
		}
	}
);

// Listen for storage changes to update context menus and action popup dynamically
chrome.storage.onChanged.addListener
(
	function (changes, areaName)
	{
		if (areaName === 'local')
		{
			updateContextMenus();
			updateActionPopup();
		}
	}
);
