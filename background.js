// Background script for RSI Assist
// Manages action popup routing based on the floating list state and per-tab click tracking.

const hasClickedAction = {};

// Initialize action popup on install or startup
chrome.runtime.onInstalled.addListener
(
	function ()
	{
		updateActiveTabActionPopup();
	}
);

// Update action popup when tab changes or activates
chrome.tabs.onActivated.addListener
(
	function (activeInfo)
	{
		updateActionPopup(activeInfo.tabId);
	}
);

chrome.tabs.onUpdated.addListener
(
	function (tabId, changeInfo, tab)
	{
		if (changeInfo.status === 'loading' || changeInfo.url)
		{
			hasClickedAction[tabId] = false;
		}
		if (changeInfo.status === 'complete' && tab.active)
		{
			updateActionPopup(tabId);
		}
	}
);

chrome.tabs.onRemoved.addListener
(
	function (tabId)
	{
		delete hasClickedAction[tabId];
	}
);

function updateActionPopup(tabId)
{
	if (!tabId)
	{
		return;
	}

	chrome.storage.local.get
	(
		['floatingList'],
		function (result)
		{
			const isFloating = !!result.floatingList;
			const clicked = !!hasClickedAction[tabId];

			if (isFloating && !clicked)
			{
				chrome.action.setPopup({ tabId: tabId, popup: '' });
			}
			else
			{
				chrome.action.setPopup({ tabId: tabId, popup: 'popup.html' });
			}
		}
	);
}

function updateActiveTabActionPopup()
{
	chrome.tabs.query
	(
		{ active: true, currentWindow: true },
		function (tabs)
		{
			if (tabs.length > 0 && tabs[0].id)
			{
				updateActionPopup(tabs[0].id);
			}
		}
	);
}

// Handle toolbar icon click when first clicked on page and floating list is on
chrome.action.onClicked.addListener
(
	function (tab)
	{
		if (tab && tab.id)
		{
			hasClickedAction[tab.id] = true;
			chrome.action.setPopup({ tabId: tab.id, popup: 'popup.html' });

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

// Listen for storage changes to update action popups across all tabs dynamically
chrome.storage.onChanged.addListener
(
	function (changes, areaName)
	{
		if (areaName === 'local')
		{
			chrome.tabs.query
			(
				{},
				function (tabs)
				{
					tabs.forEach
					(
						function (tab)
						{
							if (tab.id)
							{
								updateActionPopup(tab.id);
							}
						}
					);
				}
			);
		}
	}
);
